import { TXTVIBS_PREDICT_ENDPOINT } from '../config/api';
import {
  EmotionPredictionResult,
  TopEmotion,
  TxtVibsPredictResponse,
} from '../types/models';

export const TXTVIBS_COLD_START_THRESHOLD_MS = 2000;
const REQUEST_TIMEOUT_MS = 75000;

export class TxtVibsApiError extends Error {
  public readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'TxtVibsApiError';
    this.statusCode = statusCode;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateTxtVibsResponse(raw: unknown): TxtVibsPredictResponse {
  if (
    !isRecord(raw) ||
    typeof raw.threshold_percent !== 'number' ||
    !Array.isArray(raw.classes) ||
    !Array.isArray(raw.results)
  ) {
    throw new TxtVibsApiError(
      'Received an unexpected response format from the emotion classifier.'
    );
  }

  const results: EmotionPredictionResult[] = raw.results.map((item, idx) => {
    if (!isRecord(item) || typeof item.text !== 'string') {
      throw new TxtVibsApiError(
        `Result item #${idx + 1} is missing expected text output.`
      );
    }

    const topEmotions: TopEmotion[] = Array.isArray(item.top_emotions)
      ? item.top_emotions
          .filter(
            (e): e is Record<string, unknown> =>
              isRecord(e) &&
              typeof e.emotion === 'string' &&
              typeof e.percentage === 'number' &&
              Number.isFinite(e.percentage)
          )
          .map((e) => ({
            emotion: e.emotion as string,
            percentage: e.percentage as number,
          }))
      : [];

    const percentages: Record<string, number> = {};
    if (isRecord(item.percentages)) {
      for (const [key, val] of Object.entries(item.percentages)) {
        if (typeof val === 'number' && Number.isFinite(val)) {
          percentages[key] = val;
        }
      }
    }

    return {
      text: item.text,
      cleaned_text:
        typeof item.cleaned_text === 'string' ? item.cleaned_text : item.text,
      final_emotions: Array.isArray(item.final_emotions)
        ? item.final_emotions.map(String)
        : [],
      top_emotions: topEmotions,
      percentages,
    };
  });

  return {
    threshold_percent: raw.threshold_percent,
    classes: raw.classes.map(String),
    results,
  };
}

async function postWithTimeout(
  url: string,
  bodyPayload: string
): Promise<Response> {
  const controller = new AbortController();
  const timerId = window.setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );
  try {
    return await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: bodyPayload,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timerId);
  }
}

export async function predictEmotions(
  texts: string[]
): Promise<TxtVibsPredictResponse> {
  const cleanTexts = texts.map((t) => t.trim()).filter((t) => t.length > 0);
  if (cleanTexts.length === 0) {
    throw new TxtVibsApiError(
      'Please enter at least one comment (one per line) before analyzing.'
    );
  }

  const payload = JSON.stringify({ texts: cleanTexts });
  const candidateUrls = ['/api/txtvibs/predict', TXTVIBS_PREDICT_ENDPOINT];

  let lastError: TxtVibsApiError | null = null;

  for (let i = 0; i < candidateUrls.length; i++) {
    const url = candidateUrls[i];
    try {
      const response = await postWithTimeout(url, payload);
      const rawText = await response.text();

      if (!response.ok) {
        let detail = `Server returned HTTP ${response.status}`;
        try {
          const parsedErr = JSON.parse(rawText);
          if (typeof parsedErr?.detail === 'string') {
            detail = parsedErr.detail;
          }
        } catch {
          // Non-JSON error body
        }

        if (
          (response.status === 404 ||
            response.status === 502 ||
            response.status === 503 ||
            response.status === 504) &&
          i < candidateUrls.length - 1
        ) {
          lastError = new TxtVibsApiError(detail, response.status);
          continue;
        }

        throw new TxtVibsApiError(detail, response.status);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        if (i < candidateUrls.length - 1) {
          lastError = new TxtVibsApiError(
            'Received non-JSON response from gateway.'
          );
          continue;
        }
        throw new TxtVibsApiError(
          'Unable to parse JSON response from the emotion classifier.'
        );
      }

      return validateTxtVibsResponse(parsedJson);
    } catch (err: unknown) {
      if (err instanceof TxtVibsApiError) {
        lastError = err;
        if (i < candidateUrls.length - 1) continue;
        throw err;
      }

      const isTimeout =
        err instanceof DOMException && err.name === 'AbortError';
      const message = isTimeout
        ? 'The model server took too long to respond while waking up. Please try again.'
        : err instanceof Error
        ? err.message
        : 'Unable to reach the emotion classification server.';

      lastError = new TxtVibsApiError(message);
      if (i < candidateUrls.length - 1 && !isTimeout) {
        continue;
      }
      throw lastError;
    }
  }

  throw (
    lastError ||
    new TxtVibsApiError('Failed to connect to the emotion classification API.')
  );
}
