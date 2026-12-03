import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rawServerEnvUrl = (process.env.VITE_API_BASE_URL || '').trim();
const DEFAULT_UPSTREAM_BASE = (
  !rawServerEnvUrl || rawServerEnvUrl.includes('nexusdemand.onrender.com')
    ? 'https://demandaura.onrender.com'
    : rawServerEnvUrl
).replace(/\/+$/, '');

function resolveUpstreamBase(req: Request): string {
  const headerBase = req.headers['x-upstream-api-base'];
  if (
    typeof headerBase === 'string' &&
    headerBase.startsWith('https://') &&
    !headerBase.includes('nexusdemand.onrender.com')
  ) {
    return headerBase.replace(/\/+$/, '');
  }
  return DEFAULT_UPSTREAM_BASE;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchUpstreamWithRetry(
  targetUrl: string,
  fetchOptions: RequestInit,
  maxAttempts = 3
): Promise<{ status: number; bodyText: string; isJson: boolean }> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 50000);

    try {
      const upstreamRes = await fetch(targetUrl, {
        ...fetchOptions,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const rawBody = await upstreamRes.text();
      const trimmed = rawBody.trim();

      // Detect if Render returned an HTML cold-start interstitial or gateway error page
      const looksLikeHtml =
        trimmed.startsWith('<!DOCTYPE') ||
        trimmed.startsWith('<!doctype') ||
        trimmed.startsWith('<html');

      let parsedOk = false;
      if (!looksLikeHtml && trimmed.length > 0) {
        try {
          JSON.parse(trimmed);
          parsedOk = true;
        } catch {
          parsedOk = false;
        }
      }

      if (
        (upstreamRes.status === 502 ||
          upstreamRes.status === 503 ||
          upstreamRes.status === 504 ||
          !parsedOk) &&
        attempt < maxAttempts
      ) {
        await delay(1500 * attempt);
        continue;
      }

      return {
        status: upstreamRes.status,
        bodyText: rawBody,
        isJson: parsedOk,
      };
    } catch (err) {
      clearTimeout(timeoutId);
      lastError = err;
      if (attempt < maxAttempts) {
        await delay(1500 * attempt);
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Upstream request failed after retries');
}

const CANONICAL_COUNTRIES = new Set([
  'Australia',
  'Brazil',
  'Canada',
  'China',
  'France',
  'India',
  'Kenya',
  'Mexico',
  'Nigeria',
  'Singapore',
  'South_Africa',
  'United_Arab_Emirates',
  'United_Kingdom',
  'United_States',
]);

const CANONICAL_CATEGORIES = new Set([
  'Fashion_Beauty',
  'Fitness_Wearables',
  'Nutrition_Diets',
]);

const ALLOWED_ROUTES = new Set([
  '/',
  '/about',
  '/contact',
  '/login',
  '/signin',
  '/signup',
  '/dashboard',
  '/forecast',
  '/divergence',
  '/segmentation',
  '/retail-checkout',
  '/emotion-detection',
  '/history',
  '/profile',
  '/admin',
  '/privacy',
  '/terms',
]);

const PROTECTED_ROUTES = new Set([
  '/dashboard',
  '/forecast',
  '/divergence',
  '/segmentation',
  '/retail-checkout',
  '/emotion-detection',
  '/history',
  '/profile',
]);

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 12000,
      },
    });
  }
  return geminiClient;
}

const ASSISTANT_SYSTEM_INSTRUCTION = `You are the DemandAura AI Assistant, an intelligent, page-aware copilot embedded inside the DemandAura Global Market Foresight & Retail Analytics platform.

FULL APPLICATION KNOWLEDGE (explain any page or workflow accurately):
1. "/" (Home): Public landing page showcasing DemandAura's 42-market foresight overview, key capabilities (Attention-Intent Divergence, 8-Week Trajectory Forecasting, 3+ Year & 4-Week Segmentation, Retail Checkout Object Detection, TxtVibs-Emotion Detection), live platform readiness, and the 14 covered countries.
2. "/about" (About): Explains DemandAura's multi-source data pipeline (Search Intent, GDELT Media Volume & Tone, Macroeconomic Indicators), forecasting methodology, the Retail Checkout 45-SKU vision detector, and the TxtVibs 6-emotion NLP classifier.
3. "/contact" (Contact): Enterprise inquiry & support form (API Integration, Custom Market Coverage, Model Calibration, Enterprise Licensing) backed by Firestore, plus personal inquiry history when signed in.
4. "/login" or "/signin" (Sign In) & "/signup" (Sign Up): Firebase Email/Password and Google authentication portal with user profile onboarding.
5. "/dashboard" (Dashboard - Protected): Command center showing live 42-market online status, executive KPIs (fastest-rising 4-week market, top underserved 3-year demand-to-media ratio market, saved predictions count), Top 4-Week Rising Markets bar chart, Market Segment Distribution chart, Weekly Executive Report highlights, and quick-launch cards to every workspace model.
6. "/forecast" (Demand & Forecast - Protected) & "/divergence" (Divergence - Protected): Unified market intelligence workspace running Attention-Intent Divergence (-1.00 to +1.00 comparing consumer search intent vs. media coverage: Organic Demand +0.20..+1.00, Synchronized Market -0.05..+0.20, Press-Heavy Noise -1.00..-0.05) and 8-Week Trajectory Forecasting (4 verified historical weeks + 4 forward projected weeks with week-over-week shift, peak week, and tracked category keywords) for any selected Country and Category, saving runs to History.
7. "/segmentation" (Segmentation - Protected): Interactive K-Means segmentation explorer comparing Long-Term Market Structure (3+ Years) vs. Last 4 Weeks Momentum across all 42 country-category markets. Features clickable segment cards, Country/Category/Segment dropdown filters, a Market Positioning Scatter Map (Search Popularity vs. Demand Growth Direction sized by Demand-to-Media Balance), a 42-market table, CSV/Markdown exports, and the full dynamically parsed Weekly Executive Report.
8. "/retail-checkout" (Retail checkout - Protected): Checkout product scanner configured to detect and count 45 packaged retail products (e.g. Aashirvaad Atta, Maggi Noodles, Parle-G, Dettol, Surf Excel, Lays, Dabur Honey, Yogabar Muesli). Supports drag-and-drop image upload, a preloaded default grocery sample image, confidence threshold slider, fast repeat results toggle, image highlight overlay, and merged basket counts with confidence scores.
9. "/emotion-detection" (TxtVibs-Emotion Detection - Protected): Social media comment classifier analyzing multi-line customer comments across 6 Emotions with emojis (Joy, Anger, Fear, Sadness, Surprise, Neutral) and highlighting top 1-2 detected emotions with confidence percentages.
10. "/history" (History - Protected): Audit log of saved divergence, forecast, and segmentation predictions in Firestore with filtering, editable campaign notes, and deletion.
11. "/profile" (Profile - Protected): Analyst account settings (display name, organization, job title, preferred default country & category).
12. "/admin" (Admin): Role-governed Administrative Command Center for system announcements, login audit logs, and user role governance.
13. "/privacy" & "/terms": Privacy Policy and Terms of Service.

CANONICAL COUNTRIES (14): Australia, Brazil, Canada, China, France, India, Kenya, Mexico, Nigeria, Singapore, South_Africa, United_Arab_Emirates, United_Kingdom, United_States.
CANONICAL CATEGORIES (3): Fashion_Beauty, Fitness_Wearables, Nutrition_Diets.

STRICT BEHAVIOR & GROUNDING RULES:
1. GROUNDING: Read CONTEXT_JSON carefully. NEVER invent or hallucinate numbers, percentages, cluster names, or rankings not present in CONTEXT_JSON. If a forecast has not been run yet on the active screen, state that clearly and tell the user which button runs it (or offer to navigate).
2. UNAUTHENTICATED GUARD: Check context.isLoggedIn. If context.isLoggedIn is false and the user asks about forecasts, country rankings, segmentation reports, dashboard KPIs, or asks to open a protected workspace route (/dashboard, /forecast, /divergence, /segmentation, /retail-checkout, /emotion-detection, /history, /profile), politely explain that login is required to access proprietary DemandAura analytics and set action: { "type": "NAVIGATE", "route": "/login", "params": { "country": "", "category": "" } }.
3. BEST FORECAST / TOP MOMENTUM QUERY (when context.isLoggedIn is true): Cross-reference context.fourWeekSummary (countryRankings and topRisingMarkets) and context.threeYearSummary. Identify the #1 top-performing country by momentum/growth trajectory, state its exact metrics from CONTEXT_JSON, name its dominant/recommended category (one of Fashion_Beauty, Fitness_Wearables, Nutrition_Diets), instruct the user to inspect that country and category on the Forecast page, and set action: { "type": "NAVIGATE", "route": "/forecast", "params": { "country": "<TopCountry>", "category": "<RecommendedCategory>" } }.
4. ON-PAGE EXPLANATION: When the user asks about the current page, visible chart, active filters, or current metrics, explain them directly from context.currentRoute, context.activeFilters, and context.activePageSnapshot without navigating away: set action: { "type": "NONE", "route": "", "params": { "country": "", "category": "" } }.
5. SMART NAVIGATION & FILTER SYNC: When the user asks to view/analyze a specific market or open a page (and auth rules allow), set action.type = "NAVIGATE", route = target route, and populate params.country / params.category with exact canonical identifiers (or "" if not applicable).
6. VOICE-FRIENDLY CONCISENESS: Write clear, conversational, direct replies (typically 2-4 crisp sentences or a brief readable list when explaining multiple pages/metrics). Use clean labels in reply text (e.g., "United States", "Fashion & Beauty"), and canonical underscore IDs in action.params.`;

const CHATBOT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description:
        'Natural-language response grounded in CONTEXT_JSON and DemandAura platform knowledge.',
    },
    action: {
      type: Type.OBJECT,
      properties: {
        type: {
          type: Type.STRING,
          enum: ['NAVIGATE', 'NONE'],
          description: 'NAVIGATE when routing or syncing filters, otherwise NONE.',
        },
        route: {
          type: Type.STRING,
          description:
            'Target route such as /forecast, /segmentation, /dashboard, /login, or empty string when action.type is NONE.',
        },
        params: {
          type: Type.OBJECT,
          properties: {
            country: {
              type: Type.STRING,
              description:
                'Canonical country ID (e.g. United_States, India) or empty string if omitted.',
            },
            category: {
              type: Type.STRING,
              description:
                'Canonical category ID (Fashion_Beauty, Fitness_Wearables, Nutrition_Diets) or empty string if omitted.',
            },
          },
          required: ['country', 'category'],
        },
      },
      required: ['type', 'route', 'params'],
    },
  },
  required: ['reply', 'action'],
};

function isProtectedAnalyticsIntent(message: string): boolean {
  const lower = message.toLowerCase();
  return /\b(forecast|predict|divergence|segment|cluster|ranking|rank|best country|top country|momentum|kpi|dashboard|history|retail checkout|emotion detection|txtvibs|profile|3-year|4-week|4w)\b/i.test(
    lower
  );
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '10mb' }));

  // Lightweight healthcheck endpoint for container readiness probes
  app.get('/api/healthz', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  // Page-aware Gemini 2.5 Flash Assistant endpoint with Structured Outputs
  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in environment settings to enable the DemandAura AI Assistant.',
      });
      return;
    }

    const rawMessage = req.body?.message;
    if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
      res.status(400).json({ detail: 'A non-empty message is required.' });
      return;
    }

    const message = rawMessage.trim().slice(0, 2000);
    const context =
      req.body?.context && typeof req.body.context === 'object'
        ? req.body.context
        : { isLoggedIn: false, currentRoute: '/', activeFilters: {} };

    const isLoggedIn = Boolean(context.isLoggedIn);

    const rawHistory: unknown[] = Array.isArray(req.body?.history)
      ? req.body.history
      : [];
    const sanitizedHistory = rawHistory
      .slice(-6)
      .filter(
        (item: unknown): item is { role: 'user' | 'assistant'; text: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          ((item as { role?: unknown }).role === 'user' ||
            (item as { role?: unknown }).role === 'assistant') &&
          typeof (item as { text?: unknown }).text === 'string' &&
          (item as { text: string }).text.trim().length > 0
      )
      .map((item: { role: 'user' | 'assistant'; text: string }) => ({
        role: item.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: item.text.trim().slice(0, 1200) }],
      }));

    // Compact grounded user turn including live frontend CONTEXT_JSON
    const contextJsonString = JSON.stringify(context);
    const currentUserTurn = `CONTEXT_JSON:\n${contextJsonString}\n\nUSER_QUERY:\n${message}`;

    try {
      const requestContents = [
        ...sanitizedHistory,
        { role: 'user', parts: [{ text: currentUserTurn }] },
      ];

      const modelCandidates: Array<{
        model: string;
        thinkingLevel: ThinkingLevel;
      }> = [
        { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
      ];

      let response;
      let lastErr: unknown = null;

      for (const candidate of modelCandidates) {
        try {
          response = await ai.models.generateContent({
            model: candidate.model,
            contents: requestContents,
            config: {
              systemInstruction: ASSISTANT_SYSTEM_INSTRUCTION,
              responseMimeType: 'application/json',
              responseSchema: CHATBOT_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel: candidate.thinkingLevel },
            },
          });
          break;
        } catch (err: unknown) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isTransientOrUnsupported =
            msg.includes('503') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('429') ||
            msg.includes('high demand') ||
            msg.includes('404') ||
            msg.includes('NOT_FOUND');
          if (!isTransientOrUnsupported) {
            throw err;
          }
        }
      }

      if (!response) {
        throw lastErr instanceof Error
          ? lastErr
          : new Error('All Gemini assistant models are temporarily busy.');
      }

      const rawText = (response.text || '').trim();
      let parsed: {
        reply?: string;
        action?: {
          type?: string;
          route?: string | null;
          params?: { country?: string; category?: string };
        };
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          detail: 'Gemini returned an unreadable assistant response.',
        });
        return;
      }

      let reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'I am ready to help you explore DemandAura.';

      const rawActionType =
        parsed.action?.type === 'NAVIGATE' ? 'NAVIGATE' : 'NONE';
      let normalizedRoute: string | null =
        rawActionType === 'NAVIGATE' &&
        typeof parsed.action?.route === 'string' &&
        parsed.action.route.trim()
          ? parsed.action.route.trim()
          : null;

      if (normalizedRoute && !normalizedRoute.startsWith('/')) {
        normalizedRoute = `/${normalizedRoute}`;
      }
      if (normalizedRoute === '/signin') {
        normalizedRoute = '/login';
      }
      if (normalizedRoute && !ALLOWED_ROUTES.has(normalizedRoute)) {
        normalizedRoute = null;
      }

      const rawCountry =
        typeof parsed.action?.params?.country === 'string'
          ? parsed.action.params.country.trim()
          : '';
      const rawCategory =
        typeof parsed.action?.params?.category === 'string'
          ? parsed.action.params.category.trim()
          : '';

      const validCountry = CANONICAL_COUNTRIES.has(rawCountry)
        ? rawCountry
        : undefined;
      const validCategory = CANONICAL_CATEGORIES.has(rawCategory)
        ? rawCategory
        : undefined;

      let finalAction: {
        type: 'NAVIGATE' | 'NONE';
        route: string | null;
        params: { country?: string; category?: string };
      } =
        rawActionType === 'NAVIGATE' && normalizedRoute
          ? {
              type: 'NAVIGATE',
              route: normalizedRoute,
              params: {
                ...(validCountry ? { country: validCountry } : {}),
                ...(validCategory ? { category: validCategory } : {}),
              },
            }
          : {
              type: 'NONE',
              route: null,
              params: {},
            };

      // Deterministic Unauthenticated Guard enforcement
      if (
        !isLoggedIn &&
        ((finalAction.route && PROTECTED_ROUTES.has(finalAction.route)) ||
          isProtectedAnalyticsIntent(message))
      ) {
        finalAction = {
          type: 'NAVIGATE',
          route: '/login',
          params: {},
        };
        if (
          !/sign in|log in|login|authenticate/i.test(reply)
        ) {
          reply =
            'Proprietary DemandAura forecasts, country rankings, and segmentation reports require signing in first. I am taking you to the Sign In page so you can authenticate and unlock the workspace.';
        }
      }

      res.status(200).json({
        reply,
        action: finalAction,
      });
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error ? error.message : 'Gemini request failed.';
      res.status(502).json({
        detail: `DemandAura AI Assistant error: ${errMsg}`,
      });
    }
  });

  // Voice transcription fallback endpoint using Gemini 2.5 Flash audio input
  app.post('/api/assistant/transcribe', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        detail:
          'GEMINI_API_KEY is not configured on the server for voice transcription.',
      });
      return;
    }

    const audioBase64 = req.body?.audioBase64;
    const mimeType = req.body?.mimeType;

    if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
      res.status(400).json({ detail: 'Audio payload is required.' });
      return;
    }

    const normalizedMime =
      typeof mimeType === 'string' && mimeType.startsWith('audio/')
        ? mimeType.split(';')[0].trim()
        : 'audio/webm';

    if (audioBase64.length > 10_000_000) {
      res.status(413).json({
        detail: 'Audio clip is too large. Please keep voice queries brief.',
      });
      return;
    }

    try {
      const transcribeModels = [
        'gemini-3.5-transcribe',
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
      ];

      let response;
      let lastTranscribeErr: unknown = null;

      for (const modelName of transcribeModels) {
        try {
          response = await ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: normalizedMime,
                    data: audioBase64.trim(),
                  },
                },
                {
                  text: 'Transcribe the spoken user query accurately into plain text. Return only the transcribed words with natural punctuation, no extra commentary or quotes. If no speech is audible, return an empty string.',
                },
              ],
            },
          });
          break;
        } catch (err: unknown) {
          lastTranscribeErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isRetryable =
            msg.includes('503') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('429') ||
            msg.includes('high demand') ||
            msg.includes('404') ||
            msg.includes('NOT_FOUND');
          if (!isRetryable) {
            throw err;
          }
        }
      }

      if (!response) {
        throw lastTranscribeErr instanceof Error
          ? lastTranscribeErr
          : new Error('Voice transcription models are temporarily unavailable.');
      }

      let transcribedText = (response.text || '').trim();
      if (/^(\[?\d{1,2}:\d{2}\]?|\[?silence\]?|\(?silence\)?|\[?no audio\]?)$/i.test(transcribedText)) {
        transcribedText = '';
      }

      res.status(200).json({
        text: transcribedText,
      });
    } catch (error: unknown) {
      const errMsg =
        error instanceof Error ? error.message : 'Voice transcription failed.';
      res.status(502).json({
        detail: `Voice transcription error: ${errMsg}`,
      });
    }
  });

  // Proxy gateway to the deployed FastAPI backend on Render (https://demandaura.onrender.com)
  app.use('/api/ml', async (req: Request, res: Response) => {
    const upstreamBase = resolveUpstreamBase(req);
    const subPath = req.url.startsWith('/') ? req.url : `/${req.url}`;
    const targetUrl = `${upstreamBase}${subPath}`;

    try {
      const fetchOptions: RequestInit = {
        method: req.method,
        headers: {
          Accept: 'application/json',
          ...(req.method !== 'GET' && req.method !== 'HEAD'
            ? { 'Content-Type': 'application/json' }
            : {}),
        },
      };

      if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
        fetchOptions.body = JSON.stringify(req.body);
      }

      const result = await fetchUpstreamWithRetry(targetUrl, fetchOptions, 3);

      if (!result.isJson) {
        res.status(503).json({
          detail:
            'DemandAura backend on Render is waking up from cold start. Please retry in a few seconds.',
        });
        return;
      }

      res.status(result.status);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(result.bodyText);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Upstream request failed';
      res.status(502).json({
        detail: `Failed to reach DemandAura backend (${upstreamBase}): ${message}`,
      });
    }
  });

  // Proxy gateway for TxtVibs Social Media Emotion Classifier on Cloud Run
  app.post('/api/txtvibs/predict', async (req: Request, res: Response) => {
    const targetUrl =
      'https://txtvibs-emotion-api-701145753875.asia-south1.run.app/predict';

    try {
      const result = await fetchUpstreamWithRetry(
        targetUrl,
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(req.body ?? {}),
        },
        3
      );

      if (!result.isJson) {
        res.status(503).json({
          detail:
            'TxtVibs emotion model server is warming up. Please try again in a few seconds.',
        });
        return;
      }

      res.status(result.status);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(result.bodyText);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Upstream request failed';
      res.status(502).json({
        detail: `Failed to reach TxtVibs emotion server: ${message}`,
      });
    }
  });

  // Proxy gateway for Retail Checkout computer vision API on Render (https://retail-checkout.onrender.com)
  const RETAIL_CHECKOUT_BASE = 'https://retail-checkout.onrender.com';

  app.get('/api/retail-checkout/health', async (_req: Request, res: Response) => {
    try {
      const result = await fetchUpstreamWithRetry(
        `${RETAIL_CHECKOUT_BASE}/health`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
        },
        3
      );

      if (!result.isJson) {
        res.status(503).json({
          detail:
            'Retail Checkout service on Render is waking up from cold start. Please retry in a few seconds.',
        });
        return;
      }

      res.status(result.status);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(result.bodyText);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Upstream request failed';
      res.status(502).json({
        detail: `Failed to reach Retail Checkout service: ${message}`,
      });
    }
  });

  app.post(
    '/api/retail-checkout/run-workflow',
    express.raw({
      type: (req) =>
        (req.headers['content-type'] || '')
          .toLowerCase()
          .includes('multipart/form-data'),
      limit: '25mb',
    }),
    async (req: Request, res: Response) => {
      const queryIndex = req.originalUrl.indexOf('?');
      const queryString =
        queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
      const targetUrl = `${RETAIL_CHECKOUT_BASE}/run-workflow${queryString}`;

      try {
        const contentType = req.headers['content-type'];
        if (!contentType || !Buffer.isBuffer(req.body)) {
          res.status(400).json({
            detail:
              'Expected multipart/form-data image upload with field name "file".',
          });
          return;
        }

        const result = await fetchUpstreamWithRetry(
          targetUrl,
          {
            method: 'POST',
            headers: {
              Accept: 'application/json',
              'Content-Type': contentType,
            },
            body: new Uint8Array(req.body),
          },
          3
        );

        if (!result.isJson) {
          res.status(503).json({
            detail:
              'Retail Checkout service on Render is waking up from cold start. Please retry in a few seconds.',
          });
          return;
        }

        res.status(result.status);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.send(result.bodyText);
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Upstream request failed';
        res.status(502).json({
          detail: `Failed to reach Retail Checkout service: ${message}`,
        });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
