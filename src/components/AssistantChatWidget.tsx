import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatEntityLabel } from '../config/api';
import {
  AssistantApiError,
  sendAssistantMessage,
  transcribeAssistantAudio,
} from '../services/assistantApi';
import {
  AppPage,
  ChatbotAction,
  ChatbotActivePageState,
  ChatMessage,
  MarkdownReportResponse,
  SegmentationRecord,
} from '../types/models';
import { buildChatbotContext } from '../utils/chatbotContext';

interface SpeechRecognitionResultAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionResultAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface AssistantChatWidgetProps {
  currentPage: AppPage;
  isLoggedIn: boolean;
  userDisplayName?: string;
  preferredCountry?: string;
  preferredCategory?: string;
  overallClusters: SegmentationRecord[];
  fourWeekClusters: SegmentationRecord[];
  overallReport: MarkdownReportResponse | null;
  fourWeekReport: MarkdownReportResponse | null;
  savedPredictionsCount: number;
  activePageSnapshot: ChatbotActivePageState | null;
  onChatbotNavigate: (action: ChatbotAction) => void;
}

const STARTER_PROMPTS = [
  'Which country has the best forecast?',
  'Explain my current view',
  'Summarize 3-year segments',
  'What pages are in this app?',
];

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/United_States/g, 'United States')
    .replace(/United_Kingdom/g, 'United Kingdom')
    .replace(/United_Arab_Emirates/g, 'United Arab Emirates')
    .replace(/South_Africa/g, 'South Africa')
    .replace(/Fashion_Beauty/g, 'Fashion and Beauty')
    .replace(/Fitness_Wearables/g, 'Fitness and Wearables')
    .replace(/Nutrition_Diets/g, 'Nutrition and Diets')
    .replace(/[*_`#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getRouteLabel(page: AppPage): string {
  if (page === 'home') return '/';
  if (page === 'signin') return '/login';
  return `/${page}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export const AssistantChatWidget: React.FC<AssistantChatWidgetProps> = ({
  currentPage,
  isLoggedIn,
  userDisplayName,
  preferredCountry,
  preferredCategory,
  overallClusters,
  fourWeekClusters,
  overallReport,
  fourWeekReport,
  savedPredictionsCount,
  activePageSnapshot,
  onChatbotNavigate,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      role: 'assistant',
      text: 'Hello! I am your DemandAura AI Copilot. Ask me about any page, segmentation report, retail checkout scanner, emotion classifier, or which market currently leads momentum.',
      createdAtIso: new Date().toISOString(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);

  // Voice states
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null
  );
  const [voiceListening, setVoiceListening] = useState(false);
  const [requestingVoice, setRequestingVoice] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const recordingTimerRef = useRef<number | null>(null);
  const maxRmsRef = useRef<number>(0);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechTranscriptRef = useRef<string>('');
  const sendingRef = useRef<boolean>(false);
  const handleSendQueryRef = useRef<
    (rawText: string, viaVoice?: boolean) => Promise<void>
  >(async () => {});

  const supportsSpeechSynthesis =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    sendingRef.current = sending;
  }, [sending]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, sending]);

  const stopSpeaking = useCallback(() => {
    if (supportsSpeechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, [supportsSpeechSynthesis]);

  const speakText = useCallback(
    (text: string, messageId: string) => {
      if (!supportsSpeechSynthesis) return;
      window.speechSynthesis.cancel();

      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) return;

      const utterance = new SpeechSynthesisUtterance(cleaned);
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang.startsWith('en-US') && !v.localService) ||
        voices.find((v) => v.lang.startsWith('en')) ||
        null;
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      utterance.rate = 1.03;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        setSpeakingMessageId((prev) => (prev === messageId ? null : prev));
      };
      utterance.onerror = () => {
        setSpeakingMessageId((prev) => (prev === messageId ? null : prev));
      };

      setSpeakingMessageId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [supportsSpeechSynthesis]
  );

  const cleanupAudioMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (recordingTimerRef.current !== null) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close();
      } catch {
        // ignore
      }
      audioContextRef.current = null;
    }
    setAudioLevel(0);
    setRecordingSeconds(0);
  }, []);

  // Clean up speech & recording on unmount
  useEffect(() => {
    return () => {
      stopSpeaking();
      cleanupAudioMeter();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cleanupAudioMeter, stopSpeaking]);

  const currentContext = useMemo(
    () =>
      buildChatbotContext({
        isLoggedIn,
        userDisplayName,
        currentPage,
        overallClusters,
        fourWeekClusters,
        overallReport,
        fourWeekReport,
        savedPredictionsCount,
        activePageSnapshot,
        preferredCountry,
        preferredCategory,
      }),
    [
      isLoggedIn,
      userDisplayName,
      currentPage,
      overallClusters,
      fourWeekClusters,
      overallReport,
      fourWeekReport,
      savedPredictionsCount,
      activePageSnapshot,
      preferredCountry,
      preferredCategory,
    ]
  );

  const handleSendQuery = useCallback(
    async (rawText: string, viaVoice = false) => {
      const trimmed = rawText.trim();
      if (!trimmed || sendingRef.current) return;

      setVoiceError(null);
      stopSpeaking();

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text: trimmed,
        createdAtIso: new Date().toISOString(),
        viaVoice,
      };

      const historySnapshot = messages
        .filter((m) => !m.error && m.id !== 'welcome-1')
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));

      setMessages((prev) => [...prev, userMsg]);
      setInputValue('');
      setSending(true);

      try {
        const res = await sendAssistantMessage({
          message: trimmed,
          history: historySnapshot,
          context: currentContext,
        });

        const assistantMsgId = `assistant-${Date.now()}`;
        const assistantMsg: ChatMessage = {
          id: assistantMsgId,
          role: 'assistant',
          text: res.reply,
          action: res.action,
          createdAtIso: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);

        if (res.action.type === 'NAVIGATE' && res.action.route) {
          onChatbotNavigate(res.action);
        }

        if (supportsSpeechSynthesis && (autoSpeak || viaVoice)) {
          speakText(res.reply, assistantMsgId);
        }
      } catch (err: unknown) {
        const errMessage =
          err instanceof AssistantApiError
            ? err.message
            : err instanceof Error
            ? err.message
            : 'Unable to reach DemandAura AI Assistant.';

        setMessages((prev) => [
          ...prev,
          {
            id: `error-${Date.now()}`,
            role: 'assistant',
            text: errMessage,
            createdAtIso: new Date().toISOString(),
            error: true,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [
      autoSpeak,
      currentContext,
      messages,
      onChatbotNavigate,
      speakText,
      stopSpeaking,
      supportsSpeechSynthesis,
    ]
  );

  useEffect(() => {
    handleSendQueryRef.current = handleSendQuery;
  }, [handleSendQuery]);

  const stopVoiceCapture = useCallback(() => {
    cleanupAudioMeter();
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      try {
        if (typeof mediaRecorderRef.current.requestData === 'function') {
          mediaRecorderRef.current.requestData();
        }
      } catch {
        // ignore
      }
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setRequestingVoice(false);
    setVoiceListening(false);
  }, [cleanupAudioMeter]);

  const startWebSpeechCapture = useCallback((): boolean => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRecCtor =
      win.SpeechRecognition || win.webkitSpeechRecognition || null;

    if (!SpeechRecCtor) {
      return false;
    }

    try {
      const recognition = new SpeechRecCtor();
      recognitionRef.current = recognition;
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      speechTranscriptRef.current = '';

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
        }
        speechTranscriptRef.current = combined.trim();
        setInputValue(speechTranscriptRef.current);
      };

      recognition.onerror = (event) => {
        setVoiceListening(false);
        if (event?.error === 'not-allowed') {
          setVoiceError(
            'Microphone access is blocked. Allow microphone permission in your browser site settings and reload the page.'
          );
        } else if (event?.error === 'no-speech') {
          setVoiceError('No speech detected. Tap the mic and speak clearly.');
        } else if (event?.error && event.error !== 'aborted') {
          setVoiceError(`Voice input interrupted (${event.error}).`);
        }
      };

      recognition.onend = () => {
        setVoiceListening(false);
        recognitionRef.current = null;
        const captured = speechTranscriptRef.current.trim();
        speechTranscriptRef.current = '';
        if (captured) {
          void handleSendQueryRef.current(captured, true);
        }
      };

      setVoiceListening(true);
      recognition.start();
      return true;
    } catch {
      setVoiceListening(false);
      return false;
    }
  }, []);

  const startMediaRecorderCapture = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (!startWebSpeechCapture()) {
        setVoiceError(
          'Microphone capture is not available in this browser context. Please type your question or check HTTPS/browser permissions.'
        );
      }
      return;
    }

    setRequestingVoice(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0 || audioTracks[0].readyState === 'ended') {
        stream.getTracks().forEach((t) => t.stop());
        setRequestingVoice(false);
        setVoiceError('No active microphone input track was found.');
        return;
      }
      const isTrackMuted = Boolean(audioTracks[0].muted);

      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      maxRmsRef.current = 0;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedMime =
        typeof MediaRecorder !== 'undefined' &&
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      let recorder: MediaRecorder;
      try {
        recorder = supportedMime
          ? new MediaRecorder(stream, { mimeType: supportedMime })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onerror = () => {
        cleanupAudioMeter();
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setRequestingVoice(false);
        setVoiceListening(false);
        setVoiceError('Audio recording encountered a browser error. Please try again.');
      };

      recorder.onstop = async () => {
        const peakRms = maxRmsRef.current;
        cleanupAudioMeter();
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        setRequestingVoice(false);
        setVoiceListening(false);

        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        audioChunksRef.current = [];

        if (blob.size < 100) {
          setVoiceError('No audio was captured. Tap the mic and speak clearly.');
          return;
        }

        setTranscribingVoice(true);
        try {
          const base64 = await blobToBase64(blob);
          const transcript = await transcribeAssistantAudio({
            audioBase64: base64,
            mimeType,
          });
          if (transcript) {
            setInputValue(transcript);
            await handleSendQueryRef.current(transcript, true);
          } else if (peakRms > 0 && peakRms < 0.0008) {
            setVoiceError(
              'Microphone input was silent (0% signal). Check your mic input device or browser mute settings.'
            );
          } else {
            setVoiceError(
              'Could not detect spoken words. Speak closer to your microphone and try again.'
            );
          }
        } catch (err: unknown) {
          setVoiceError(
            err instanceof Error ? err.message : 'Voice transcription failed.'
          );
        } finally {
          setTranscribingVoice(false);
        }
      };

      // Start recording and UI timers IMMEDIATELY before initializing AudioContext
      // so suspended AudioContext policies in iframes can never block recording from starting.
      setRecordingSeconds(0);
      if (recordingTimerRef.current !== null) {
        window.clearInterval(recordingTimerRef.current);
      }
      const captureStartMs = Date.now();
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(
          Math.max(0, Math.floor((Date.now() - captureStartMs) / 1000))
        );
      }, 500);

      setVoiceError(
        isTrackMuted
          ? 'Your microphone appears muted at the system or browser level.'
          : null
      );
      setRequestingVoice(false);
      setVoiceListening(true);

      try {
        recorder.start(250);
      } catch {
        recorder.start();
      }

      // Live audio level meter + post-speech auto-silence stop (non-blocking)
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            void ctx.resume().catch(() => {
              // ignore; manual Send voice button works even when AudioContext stays suspended
            });
          }
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 512;
          source.connect(analyser);

          const dataArray = new Uint8Array(analyser.fftSize);
          const startedAt = Date.now();
          let hasSpoken = false;
          let lastSpeechAt = startedAt;
          let lastMeterUiAt = 0;

          const tick = () => {
            if (
              !mediaRecorderRef.current ||
              mediaRecorderRef.current.state !== 'recording'
            ) {
              return;
            }
            analyser.getByteTimeDomainData(dataArray);
            let sumSq = 0;
            for (let i = 0; i < dataArray.length; i++) {
              const norm = (dataArray[i] - 128) / 128;
              sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / dataArray.length);
            if (rms > maxRmsRef.current) {
              maxRmsRef.current = rms;
            }
            const now = Date.now();

            if (now - lastMeterUiAt > 65) {
              lastMeterUiAt = now;
              setAudioLevel(Math.min(100, Math.round(rms * 900)));
            }

            if (rms > 0.005) {
              hasSpoken = true;
              lastSpeechAt = now;
            }

            // Stop automatically 1.5s after the user finishes speaking, or at 15s max
            if (
              (hasSpoken && now - lastSpeechAt > 1500) ||
              now - startedAt > 15000
            ) {
              if (mediaRecorderRef.current?.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              return;
            }

            meterRafRef.current = requestAnimationFrame(tick);
          };

          meterRafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // AudioContext optional; manual Stop/Send still works cleanly
      }
    } catch (err: unknown) {
      cleanupAudioMeter();
      setRequestingVoice(false);
      setVoiceListening(false);
      const errName = err instanceof DOMException ? err.name : '';
      if (
        errName === 'NotAllowedError' ||
        errName === 'PermissionDeniedError' ||
        errName === 'SecurityError'
      ) {
        setVoiceError(
          'Microphone permission is blocked. Click the lock/site-settings icon in your browser address bar to allow Microphone access, then reload the page.'
        );
      } else if (
        errName === 'NotFoundError' ||
        errName === 'DevicesNotFoundError'
      ) {
        setVoiceError('No microphone device was found on your system.');
      } else if (errName === 'NotReadableError') {
        setVoiceError(
          'Your microphone is currently in use by another app or tab.'
        );
      } else if (!startWebSpeechCapture()) {
        setVoiceError(
          err instanceof Error && err.message
            ? `Microphone error: ${err.message}`
            : 'Unable to access microphone.'
        );
      }
    }
  }, [cleanupAudioMeter, startWebSpeechCapture]);

  const startVoiceCapture = useCallback(() => {
    if (sending || transcribingVoice || requestingVoice) return;
    stopSpeaking();
    setVoiceError(null);

    if (
      typeof MediaRecorder !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      void startMediaRecorderCapture();
      return;
    }

    if (!startWebSpeechCapture()) {
      setVoiceError('Voice input is not supported in this browser.');
    }
  }, [
    requestingVoice,
    sending,
    startMediaRecorderCapture,
    startWebSpeechCapture,
    stopSpeaking,
    transcribingVoice,
  ]);

  const handleResetChat = () => {
    stopSpeaking();
    stopVoiceCapture();
    setVoiceError(null);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: 'Conversation reset. Ask me about any page, visible metrics, market forecasts, or say where you would like to navigate.',
        createdAtIso: new Date().toISOString(),
      },
    ]);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSendQuery(inputValue, false);
  };

  const currentRouteLabel = getRouteLabel(currentPage);

  return (
    <>
      {/* Floating Launcher Button (Closed State) */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open DemandAura AI Assistant"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#070E24] text-white border border-cyan-500/40 shadow-2xl hover:border-cyan-400 hover:bg-[#0B1636] transition-all cursor-pointer group"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-400 via-cyan-500 to-indigo-500 flex items-center justify-center text-slate-950 shadow-sm shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <span className="text-left pr-1">
            <span className="block text-xs font-semibold leading-tight text-white">
              DemandAura AI
            </span>
            <span className="block text-[11px] leading-tight text-cyan-300/90">
              Voice &amp; Page Copilot
            </span>
          </span>
          <MessageSquare className="w-4 h-4 text-slate-400 group-hover:text-cyan-300 transition-colors shrink-0" />
        </button>
      )}

      {/* Expanded Assistant Drawer */}
      {isOpen && (
        <section
          aria-label="DemandAura AI Assistant"
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[420px] h-[min(630px,calc(100vh-5.5rem))] flex flex-col rounded-2xl bg-[#070E24] text-slate-100 border border-slate-700/90 shadow-2xl overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#070E24] via-[#0C193B] to-[#070E24] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-400 via-cyan-500 to-indigo-500 flex items-center justify-center text-slate-950 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  DemandAura AI Assistant
                </div>
                <div className="text-[11px] text-slate-400 font-mono truncate">
                  {currentRouteLabel} · {isLoggedIn ? 'Signed in' : 'Guest mode'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {supportsSpeechSynthesis && (
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoSpeak;
                    setAutoSpeak(next);
                    if (!next) stopSpeaking();
                  }}
                  title={
                    autoSpeak
                      ? 'Disable automatic voice replies'
                      : 'Enable automatic voice replies'
                  }
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    autoSpeak
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-slate-900/70 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  {autoSpeak ? (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>Voice</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleResetChat}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  stopVoiceCapture();
                  setIsOpen(false);
                }}
                title="Close assistant"
                aria-label="Close assistant"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Context Strip (when filters are active on Forecast / Segmentation) */}
          {isLoggedIn &&
            (activePageSnapshot?.country || activePageSnapshot?.category) && (
              <div className="px-4 py-1.5 bg-slate-900/90 border-b border-slate-800/80 text-[11px] text-cyan-200/90 flex items-center justify-between gap-2 shrink-0">
                <span className="truncate">
                  Active focus:{' '}
                  <strong className="text-white">
                    {activePageSnapshot.country
                      ? formatEntityLabel(activePageSnapshot.country)
                      : 'All Countries'}
                  </strong>
                  {activePageSnapshot.category
                    ? ` · ${formatEntityLabel(activePageSnapshot.category)}`
                    : ''}
                </span>
                {typeof activePageSnapshot.forecastAvg === 'number' && (
                  <span className="font-mono-tabular text-teal-300 shrink-0">
                    4W Avg {activePageSnapshot.forecastAvg.toFixed(1)}
                  </span>
                )}
              </div>
            )}

          {/* Chat Message Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 bg-[#09122B]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isSpeaking = speakingMessageId === msg.id;
              const hasNavAction =
                msg.action?.type === 'NAVIGATE' && msg.action.route;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white rounded-br-sm shadow-sm'
                        : msg.error
                        ? 'bg-rose-950/70 border border-rose-500/50 text-rose-100 rounded-bl-sm'
                        : 'bg-[#0F1A38] border border-slate-700/80 text-slate-100 rounded-bl-sm'
                    }`}
                  >
                    <div>{msg.text}</div>

                    {hasNavAction && msg.action && (
                      <div className="mt-2.5 pt-2 border-t border-slate-700/70 flex items-center justify-between gap-2 text-[11px] text-cyan-300">
                        <span className="inline-flex items-center gap-1 font-mono truncate">
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Opened {msg.action.route}
                            {msg.action.params.country
                              ? ` · ${formatEntityLabel(msg.action.params.country)}`
                              : ''}
                            {msg.action.params.category
                              ? ` · ${formatEntityLabel(msg.action.params.category)}`
                              : ''}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>

                  {!isUser && !msg.error && supportsSpeechSynthesis && (
                    <div className="mt-1 pl-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          isSpeaking
                            ? stopSpeaking()
                            : speakText(msg.text, msg.id)
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="w-3 h-3 text-cyan-400" />
                            <span>Stop reading</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm px-3.5 py-2.5 bg-[#0F1A38] border border-slate-700/80 text-xs text-cyan-200 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  <span>Analyzing live DemandAura context...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Starter Quick-Action Prompts */}
          {messages.length <= 2 && !sending && (
            <div className="px-3.5 py-2 bg-[#081026] border-t border-slate-800/80 flex flex-wrap gap-1.5 shrink-0">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending || voiceListening || transcribingVoice}
                  onClick={() => void handleSendQuery(prompt, false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700/80 hover:border-cyan-500/60 hover:text-cyan-200 text-[11px] text-slate-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Voice Status / Error Feedback */}
          {(requestingVoice || voiceListening || transcribingVoice || voiceError) && (
            <div className="px-3.5 py-2 bg-slate-950/95 border-t border-slate-800 text-[11px] flex items-center justify-between gap-2 shrink-0">
              {requestingVoice ? (
                <span className="text-cyan-300 inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Requesting microphone access...</span>
                </span>
              ) : voiceListening ? (
                <>
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Mic className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="text-rose-200 truncate">
                      Listening (0:{String(recordingSeconds).padStart(2, '0')}) — speak now
                    </span>
                    <div
                      aria-hidden="true"
                      className="flex items-center gap-0.5 h-3.5 shrink-0"
                    >
                      {[0.4, 0.75, 1, 0.7, 0.45].map((scale, i) => (
                        <span
                          key={i}
                          className="w-1 rounded-full bg-cyan-400 transition-all duration-75"
                          style={{
                            height: `${Math.max(
                              22,
                              Math.round(audioLevel * scale)
                            )}%`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={stopVoiceCapture}
                    className="px-2.5 py-1 rounded-md bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Send voice
                  </button>
                </>
              ) : transcribingVoice ? (
                <span className="text-cyan-300 inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>Transcribing speech...</span>
                </span>
              ) : (
                <div className="flex items-start justify-between gap-2 w-full">
                  <span className="text-amber-300 leading-relaxed flex-1">
                    {voiceError}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVoiceError(null)}
                    aria-label="Dismiss microphone notice"
                    className="text-slate-400 hover:text-white p-0.5 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="p-3 bg-[#070E24] border-t border-slate-800 flex items-center gap-2 shrink-0"
          >
            <button
              type="button"
              disabled={sending || transcribingVoice || requestingVoice}
              onClick={() =>
                voiceListening ? stopVoiceCapture() : startVoiceCapture()
              }
              title={
                voiceListening
                  ? 'Stop and send voice'
                  : 'Ask with your voice'
              }
              aria-label={
                voiceListening ? 'Stop voice input' : 'Start voice input'
              }
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                voiceListening
                  ? 'bg-rose-600/20 border-rose-500 text-rose-300 hover:bg-rose-600/30'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50'
              }`}
            >
              {requestingVoice ? (
                <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
              ) : voiceListening ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={inputValue}
              disabled={sending || transcribingVoice}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={
                voiceListening
                  ? 'Listening — speak now, then tap Send voice'
                  : 'Ask about forecasts, segments, or pages...'
              }
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={
                !inputValue.trim() || sending || transcribingVoice
              }
              aria-label="Send message"
              className="p-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 font-semibold hover:brightness-110 transition-all cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </>
  );
};
