import { RETAIL_CHECKOUT_ENDPOINTS } from '../config/api';
import {
  RetailCheckoutDetection,
  RetailCheckoutHealthResponse,
  RetailCheckoutResponse,
} from '../types/models';

export const RETAIL_CHECKOUT_COLD_START_MS = 3000;
const HEALTH_TIMEOUT_MS = 55000;
const WORKFLOW_TIMEOUT_MS = 90000;

export class RetailCheckoutApiError extends Error {
  public readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'RetailCheckoutApiError';
    this.statusCode = statusCode;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateHealthResponse(raw: unknown): RetailCheckoutHealthResponse {
  if (isRecord(raw) && typeof raw.status === 'string') {
    return raw as RetailCheckoutHealthResponse;
  }
  if (isRecord(raw)) {
    return { status: 'ok', ...raw };
  }
  return { status: 'ok' };
}

function validateWorkflowResponse(raw: unknown): RetailCheckoutResponse {
  if (!isRecord(raw)) {
    throw new RetailCheckoutApiError(
      'Received an unexpected response format from the Retail Checkout service.'
    );
  }

  if (
    !isRecord(raw.image_size) ||
    typeof raw.image_size.width !== 'number' ||
    typeof raw.image_size.height !== 'number'
  ) {
    throw new RetailCheckoutApiError(
      'Response is missing valid image_size dimensions.'
    );
  }

  if (!Array.isArray(raw.detections)) {
    throw new RetailCheckoutApiError(
      'Response is missing detections array.'
    );
  }

  const detections: RetailCheckoutDetection[] = raw.detections.map(
    (item, idx) => {
      if (
        !isRecord(item) ||
        typeof item.x !== 'number' ||
        typeof item.y !== 'number' ||
        typeof item.width !== 'number' ||
        typeof item.height !== 'number' ||
        typeof item.confidence !== 'number' ||
        typeof item.class !== 'string'
      ) {
        throw new RetailCheckoutApiError(
          `Detection item #${idx + 1} has an invalid bounding box schema.`
        );
      }

      return {
        width: item.width,
        height: item.height,
        x: item.x,
        y: item.y,
        confidence: item.confidence,
        class_id: typeof item.class_id === 'number' ? item.class_id : idx,
        class: item.class,
        detection_id:
          typeof item.detection_id === 'string'
            ? item.detection_id
            : `det-${idx}`,
        parent_id:
          typeof item.parent_id === 'string' ? item.parent_id : undefined,
      };
    }
  );

  const classCounts: Record<string, number> = {};
  if (isRecord(raw.class_counts)) {
    for (const [k, v] of Object.entries(raw.class_counts)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        classCounts[k] = v;
      }
    }
  } else {
    for (const d of detections) {
      classCounts[d.class] = (classCounts[d.class] || 0) + 1;
    }
  }

  return {
    workspace_name:
      typeof raw.workspace_name === 'string' ? raw.workspace_name : undefined,
    workflow_id:
      typeof raw.workflow_id === 'string' ? raw.workflow_id : undefined,
    image_size: {
      width: raw.image_size.width,
      height: raw.image_size.height,
    },
    total_detections:
      typeof raw.total_detections === 'number'
        ? raw.total_detections
        : detections.length,
    class_counts: classCounts,
    detections,
  };
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timerId);
  }
}

export async function checkRetailCheckoutHealth(): Promise<RetailCheckoutHealthResponse> {
  const candidates = [
    '/api/retail-checkout/health',
    RETAIL_CHECKOUT_ENDPOINTS.HEALTH,
  ];

  let lastError: RetailCheckoutApiError | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const url = candidates[i];
    try {
      const res = await fetchWithTimeout(
        url,
        { method: 'GET', headers: { Accept: 'application/json' } },
        HEALTH_TIMEOUT_MS
      );
      const rawText = await res.text();

      if (!res.ok) {
        let detail = `Health check failed (HTTP ${res.status})`;
        try {
          const parsed = JSON.parse(rawText);
          if (typeof parsed?.detail === 'string') detail = parsed.detail;
        } catch {
          // non-JSON
        }
        lastError = new RetailCheckoutApiError(detail, res.status);
        if (i < candidates.length - 1) continue;
        throw lastError;
      }

      try {
        const json = JSON.parse(rawText);
        return validateHealthResponse(json);
      } catch {
        return { status: 'ok' };
      }
    } catch (err: unknown) {
      if (err instanceof RetailCheckoutApiError) {
        lastError = err;
        if (i < candidates.length - 1) continue;
        throw err;
      }
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      lastError = new RetailCheckoutApiError(
        isAbort
          ? 'Status check timed out while waking the scanner service.'
          : err instanceof Error
          ? err.message
          : 'Unable to reach Retail Checkout service.'
      );
      if (i < candidates.length - 1 && !isAbort) continue;
      throw lastError;
    }
  }

  throw (
    lastError ||
    new RetailCheckoutApiError('Retail Checkout health check failed.')
  );
}

export async function runRetailCheckoutWorkflow(
  file: File,
  options: {
    minConfidence: number;
    useCache: boolean;
  }
): Promise<RetailCheckoutResponse> {
  const clampedConfidence = Math.max(
    0,
    Math.min(1, Number(options.minConfidence.toFixed(2)))
  );

  const params = new URLSearchParams({
    min_confidence: String(clampedConfidence),
    use_cache: String(options.useCache),
  });
  const qs = params.toString();

  const candidateUrls = [
    `/api/retail-checkout/run-workflow?${qs}`,
    `${RETAIL_CHECKOUT_ENDPOINTS.RUN_WORKFLOW}?${qs}`,
  ];

  let lastError: RetailCheckoutApiError | null = null;

  for (let i = 0; i < candidateUrls.length; i++) {
    const url = candidateUrls[i];
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: formData,
        },
        WORKFLOW_TIMEOUT_MS
      );

      const rawText = await response.text();

      if (!response.ok) {
        let detail = `Detection request failed (HTTP ${response.status})`;
        try {
          const parsedErr = JSON.parse(rawText);
          if (typeof parsedErr?.detail === 'string') {
            detail = parsedErr.detail;
          } else if (Array.isArray(parsedErr?.detail)) {
            detail = parsedErr.detail
              .map((d: { msg?: string; loc?: unknown[] }) =>
                d.msg ? d.msg : JSON.stringify(d)
              )
              .join('; ');
          }
        } catch {
          // non-JSON
        }

        if (
          (response.status === 404 ||
            response.status === 502 ||
            response.status === 503 ||
            response.status === 504) &&
          i < candidateUrls.length - 1
        ) {
          lastError = new RetailCheckoutApiError(detail, response.status);
          continue;
        }

        throw new RetailCheckoutApiError(detail, response.status);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        if (i < candidateUrls.length - 1) {
          lastError = new RetailCheckoutApiError(
            'Received non-JSON response from gateway.'
          );
          continue;
        }
        throw new RetailCheckoutApiError(
          'Unable to parse JSON response from Retail Checkout service.'
        );
      }

      return validateWorkflowResponse(parsedJson);
    } catch (err: unknown) {
      if (err instanceof RetailCheckoutApiError) {
        lastError = err;
        if (i < candidateUrls.length - 1) continue;
        throw err;
      }

      const isTimeout =
        err instanceof DOMException && err.name === 'AbortError';
      const message = isTimeout
        ? 'The Retail Checkout service took too long to respond while starting up. Please try again.'
        : err instanceof Error
        ? err.message
        : 'Network error while sending checkout image.';

      lastError = new RetailCheckoutApiError(message);
      if (i < candidateUrls.length - 1 && !isTimeout) {
        continue;
      }
      throw lastError;
    }
  }

  throw (
    lastError ||
    new RetailCheckoutApiError('Failed to execute Retail Checkout workflow.')
  );
}
