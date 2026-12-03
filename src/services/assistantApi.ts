import { ChatbotContextPayload, ChatbotResponse } from '../types/models';

export interface AssistantChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export class AssistantApiError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AssistantApiError';
    this.statusCode = statusCode;
  }
}

export async function sendAssistantMessage(params: {
  message: string;
  history: AssistantChatHistoryItem[];
  context: ChatbotContextPayload;
}): Promise<ChatbotResponse> {
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(params),
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const detail =
      (payload && typeof payload.detail === 'string' && payload.detail) ||
      `Assistant request failed with status ${res.status}.`;
    throw new AssistantApiError(detail, res.status);
  }

  if (
    !payload ||
    typeof payload.reply !== 'string' ||
    !payload.action ||
    typeof payload.action.type !== 'string'
  ) {
    throw new AssistantApiError(
      'Received an unexpected response format from the DemandAura assistant.',
      502
    );
  }

  return payload as ChatbotResponse;
}

export async function transcribeAssistantAudio(params: {
  audioBase64: string;
  mimeType: string;
}): Promise<string> {
  const res = await fetch('/api/assistant/transcribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(params),
  });

  const payload = await res.json().catch(() => null);

  if (!res.ok) {
    const detail =
      (payload && typeof payload.detail === 'string' && payload.detail) ||
      `Voice transcription failed with status ${res.status}.`;
    throw new AssistantApiError(detail, res.status);
  }

  return typeof payload?.text === 'string' ? payload.text.trim() : '';
}
