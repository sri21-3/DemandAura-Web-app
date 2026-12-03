import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Flame,
  Frown,
  Loader2,
  MessageSquareText,
  Minus,
  RotateCcw,
  Smile,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  predictEmotions,
  TXTVIBS_COLD_START_THRESHOLD_MS,
  TxtVibsApiError,
} from '../services/txtVibsApi';
import {
  EmotionPredictionResult,
  TopEmotion,
  TxtVibsPredictResponse,
} from '../types/models';

const DEFAULT_SAMPLE_COMMENTS = [
  "I'm so excited!! 😍 Can't wait to buy this!",
  "Why is the delivery delayed again?! Honestly worried it won't arrive on time.",
].join('\n');

interface EmotionVisualStyle {
  label: string;
  emoji: string;
  badgeClass: string;
  icon: React.FC<{ className?: string }>;
}

const EMOTION_STYLES: Record<string, EmotionVisualStyle> = {
  joy: {
    label: 'Joy',
    emoji: '😊',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: Smile,
  },
  anger: {
    label: 'Anger',
    emoji: '😠',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: Flame,
  },
  fear: {
    label: 'Fear',
    emoji: '😨',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    icon: AlertTriangle,
  },
  sadness: {
    label: 'Sadness',
    emoji: '😢',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    icon: Frown,
  },
  surprise: {
    label: 'Surprise',
    emoji: '😲',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    icon: Zap,
  },
  neutral: {
    label: 'Neutral',
    emoji: '😐',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200',
    icon: Minus,
  },
};

function getEmotionStyle(emotion: string): EmotionVisualStyle {
  const key = emotion.trim().toLowerCase();
  return (
    EMOTION_STYLES[key] || {
      label: emotion.charAt(0).toUpperCase() + emotion.slice(1),
      emoji: '✨',
      badgeClass: 'bg-cyan-50 text-cyan-900 border-cyan-200',
      icon: Sparkles,
    }
  );
}

function parseFinalEmotionString(entry: string): TopEmotion | null {
  const match = entry.match(/^([a-zA-Z_]+)\s*\(\s*([\d.]+)%\s*\)$/);
  if (!match) return null;
  const pct = Number.parseFloat(match[2]);
  if (!Number.isFinite(pct)) return null;
  return { emotion: match[1].toLowerCase(), percentage: pct };
}

function getTopHighlightedEmotions(
  result: EmotionPredictionResult
): TopEmotion[] {
  if (result.top_emotions && result.top_emotions.length > 0) {
    return result.top_emotions.slice(0, 2);
  }

  const parsedFinal = result.final_emotions
    .map(parseFinalEmotionString)
    .filter((item): item is TopEmotion => item !== null);
  if (parsedFinal.length > 0) {
    return parsedFinal.slice(0, 2);
  }

  return Object.entries(result.percentages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([emotion, percentage]) => ({ emotion, percentage }));
}

export const EmotionDetectionPage: React.FC = () => {
  const [commentsInput, setCommentsInput] = useState<string>(
    DEFAULT_SAMPLE_COMMENTS
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<TxtVibsPredictResponse | null>(null);

  const timerRef = useRef<number | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const parsedLines = useMemo(
    () =>
      commentsInput
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    [commentsInput]
  );

  const isColdStart = loading && elapsedMs >= TXTVIBS_COLD_START_THRESHOLD_MS;

  const handleAnalyzeEmotions = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;

    if (parsedLines.length === 0) {
      setError('Please enter at least one social media comment to analyze.');
      return;
    }

    setLoading(true);
    setElapsedMs(0);
    setError(null);

    const startTs = performance.now();
    timerRef.current = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - startTs));
    }, 200);

    try {
      const data = await predictEmotions(parsedLines);
      setResponse(data);
      if (resultsRef.current && window.innerWidth < 1024) {
        resultsRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof TxtVibsApiError || err instanceof Error
          ? err.message
          : 'Failed to classify emotions. Please try again.';
      setError(msg);
    } finally {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-6">
      {/* Page Header Banner */}
      <div className="bg-aura-banner text-white rounded-2xl px-6 py-6 border border-slate-800 shadow-lg space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300 font-medium">
          <span>Social Media Emotion Classifier</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-300">
            6 Emotions: 😠 Anger, 😨 Fear, 😊 Joy, 😐 Neutral, 😢 Sadness, 😲 Surprise
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          TxtVibs-Emotion Detection
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
          Classify emotional tone across social media comments, customer
          feedback, and community discussions. Enter one comment per line to
          detect the top emotional signals for each comment.
        </p>
      </div>

      {/* Cold-Start Latency Banner */}
      {isColdStart && (
        <div
          role="status"
          aria-live="polite"
          className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2.5 text-xs font-semibold text-amber-900">
            <Loader2 className="w-4 h-4 text-amber-600 animate-spin shrink-0" />
            <span>Warming up model server, please wait...</span>
          </div>
          <div className="text-xs font-mono-tabular text-amber-800">
            Elapsed: {(elapsedMs / 1000).toFixed(1)}s · First inference after
            inactivity may take 15–40s
          </div>
        </div>
      )}

      {/* Error Alert Banner */}
      {error && !loading && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-red-950">
                Emotion Analysis Request Failed
              </div>
              <p className="text-xs text-red-800 leading-relaxed">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleAnalyzeEmotions()}
            className="px-4 py-2 text-xs font-semibold text-white bg-red-900 hover:bg-red-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Main Split Grid: Input Controls + Classification Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Input Section */}
        <form
          onSubmit={handleAnalyzeEmotions}
          className="lg:col-span-5 card-aura rounded-2xl p-6 space-y-5 relative overflow-hidden"
          noValidate
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-teal-400 via-cyan-500 to-indigo-500" />

          <div className="flex items-start justify-between gap-3 pt-1">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900">
                Social Media Comments Input
              </h2>
              <p className="text-xs text-slate-500">
                Enter one comment per line. Emojis and contractions are
                automatically normalized before classification.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="txtvibs-comments-input"
                className="text-xs font-semibold text-slate-800"
              >
                Comments Batch (One Per Line)
              </label>
              <span className="text-xs text-slate-500 font-mono-tabular">
                {parsedLines.length}{' '}
                {parsedLines.length === 1 ? 'comment' : 'comments'} ready
              </span>
            </div>

            <textarea
              id="txtvibs-comments-input"
              rows={7}
              disabled={loading}
              value={commentsInput}
              onChange={(e) => setCommentsInput(e.target.value)}
              placeholder={
                "Paste one social media comment per line...\nExample: I'm so excited!! 😍 Can't wait to buy this!"
              }
              className="w-full px-3.5 py-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600 disabled:bg-slate-50 disabled:text-slate-500 resize-y"
            />

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setCommentsInput(DEFAULT_SAMPLE_COMMENTS);
                  setError(null);
                }}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Sample Comments</span>
              </button>

              <button
                type="button"
                disabled={loading || commentsInput.length === 0}
                onClick={() => {
                  setCommentsInput('');
                  setError(null);
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || parsedLines.length === 0}
            aria-busy={loading}
            className="w-full py-3 px-4 text-sm font-semibold text-white btn-aura-primary rounded-xl disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 shadow-md"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {isColdStart
                    ? `Warming up model server (${(elapsedMs / 1000).toFixed(
                        1
                      )}s)...`
                    : `Analyzing Emotions (${(elapsedMs / 1000).toFixed(
                        1
                      )}s)...`}
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-cyan-300" />
                <span>Analyze Emotions</span>
              </>
            )}
          </button>

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-800">
              6 Emotions
            </div>
            <p className="leading-relaxed text-slate-600">
              😠 Anger · 😨 Fear · 😊 Joy · 😐 Neutral · 😢 Sadness · 😲 Surprise
            </p>
          </div>
        </form>

        {/* Right Column: Classification Results */}
        <div ref={resultsRef} className="lg:col-span-7 space-y-4">
          {loading ? (
            <div className="card-aura rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <Loader2 className="w-4 h-4 text-cyan-600 animate-spin" />
                  <span>
                    {isColdStart
                      ? 'Warming up model server, please wait...'
                      : `Classifying ${parsedLines.length} ${
                          parsedLines.length === 1 ? 'comment' : 'comments'
                        }...`}
                  </span>
                </div>
                <span className="text-xs font-mono-tabular text-slate-500">
                  {(elapsedMs / 1000).toFixed(1)}s
                </span>
              </div>

              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="p-5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                  >
                    <div className="h-4 w-3/4 bg-slate-200/80 rounded animate-pulse" />
                    <div className="flex gap-2">
                      <div className="h-7 w-28 bg-slate-200/80 rounded-lg animate-pulse" />
                      <div className="h-7 w-24 bg-slate-200/80 rounded-lg animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : response ? (
            <div className="space-y-4">
              {/* Summary Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                <h2 className="text-sm font-bold text-slate-900">
                  Classification Results ({response.results.length}{' '}
                  {response.results.length === 1 ? 'Comment' : 'Comments'})
                </h2>
              </div>

              {/* Analyzed Comment Cards */}
              {response.results.map((item, idx) => {
                const topBadges = getTopHighlightedEmotions(item);

                return (
                  <article
                    key={`${idx}-${item.text.slice(0, 24)}`}
                    className="card-aura rounded-2xl p-6 space-y-4"
                  >
                    {/* Comment Index + Original Text */}
                    <div className="space-y-1.5">
                      <div className="text-xs text-slate-500 font-mono-tabular">
                        Comment #{idx + 1}
                      </div>
                      <p className="text-sm sm:text-base font-semibold text-slate-900 leading-relaxed">
                        {item.text}
                      </p>
                      {item.cleaned_text &&
                        item.cleaned_text !== item.text.toLowerCase() && (
                          <div className="text-xs text-slate-500">
                            Normalized text:{' '}
                            <span className="font-mono text-slate-600">
                              {item.cleaned_text}
                            </span>
                          </div>
                        )}
                    </div>

                    {/* Top 1-2 Detected Emotion Badges */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-medium text-slate-500">
                        Top Detected{' '}
                        {topBadges.length === 1 ? 'Emotion' : 'Emotions'}
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {topBadges.map((top) => {
                          const style = getEmotionStyle(top.emotion);
                          return (
                            <span
                              key={top.emotion}
                              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold ${style.badgeClass}`}
                            >
                              <span aria-hidden="true">{style.emoji}</span>
                              <span>{style.label}</span>
                              <span className="font-mono-tabular font-bold">
                                {top.percentage.toFixed(1)}%
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* Clean Initial / Empty State */
            <div className="card-aura rounded-2xl p-10 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-50 border border-cyan-100 flex items-center justify-center text-cyan-700">
                <MessageSquareText className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="text-base font-bold text-slate-900">
                  Ready to Classify Social Media Emotions
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Two sample comments are pre-filled on the left. Click{' '}
                  <strong className="text-slate-900">Analyze Emotions</strong>{' '}
                  to highlight the top detected emotional signals for each
                  comment.
                </p>
              </div>
              <button
                type="button"
                disabled={loading || parsedLines.length === 0}
                onClick={() => handleAnalyzeEmotions()}
                className="px-5 py-2.5 text-xs font-semibold text-white btn-aura-primary rounded-xl cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                <span>Analyze Sample Comments</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
