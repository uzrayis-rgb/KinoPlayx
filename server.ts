import dotenv from 'dotenv';
dotenv.config();

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { BotStore } from './server/botStore.ts';
import {
  checkUserSubscriptions,
  handleTelegramUpdate,
  isSafeHttpsUrl,
  isSafeTelegramUrl,
  type BotDependencies,
  type PublicCatalogMovie,
  type PublicCategory,
  type PublicMandatoryChannel,
  type TelegramCallResult,
  type TelegramUpdate,
} from './server/telegramBot.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const TELEGRAM_BOT_USERNAME = (process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, '');
const RAW_TELEGRAM_WEBHOOK_SECRET = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
const TELEGRAM_WEBHOOK_SECRET_PATTERN = /^[A-Za-z0-9_-]{1,256}$/;
const TELEGRAM_WEBHOOK_SECRET_NORMALIZED =
  Boolean(RAW_TELEGRAM_WEBHOOK_SECRET) && !TELEGRAM_WEBHOOK_SECRET_PATTERN.test(RAW_TELEGRAM_WEBHOOK_SECRET);
const TELEGRAM_WEBHOOK_SECRET = !RAW_TELEGRAM_WEBHOOK_SECRET
  ? ''
  : TELEGRAM_WEBHOOK_SECRET_NORMALIZED
    ? crypto.createHash('sha256').update(RAW_TELEGRAM_WEBHOOK_SECRET, 'utf8').digest('hex')
    : RAW_TELEGRAM_WEBHOOK_SECRET;
const TELEGRAM_MODE = (process.env.TELEGRAM_MODE || 'auto').trim().toLowerCase();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'uzrayis@gmail.com').trim();
const APP_URL = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/$/, '');

// Structured secret-safe logger for Render Logs
function redactSecrets(value: string): string {
  let out = value;
  if (TELEGRAM_BOT_TOKEN) {
    out = out.split(TELEGRAM_BOT_TOKEN).join('[REDACTED_TOKEN]');
  }
  if (RAW_TELEGRAM_WEBHOOK_SECRET) {
    out = out.split(RAW_TELEGRAM_WEBHOOK_SECRET).join('[REDACTED_SECRET]');
  }
  if (TELEGRAM_WEBHOOK_SECRET) {
    out = out.split(TELEGRAM_WEBHOOK_SECRET).join('[REDACTED_SECRET]');
  }
  return out;
}

function logBot(level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>): void {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    scope: 'PLAYX-BOT',
    level,
    event,
    ...(meta || {}),
  });
  const safe = redactSecrets(entry);
  if (level === 'error') console.error(safe);
  else if (level === 'warn') console.warn(safe);
  else console.log(safe);
}

// Initialize Firebase Admin (ID token verification needs zero IAM; Firestore Admin activates only if service account JSON is provided)
let adminFirestore: Firestore | null = null;
const rawServiceAccount = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
let adminApp;
if (getApps().length) {
  adminApp = getApp();
} else if (rawServiceAccount) {
  try {
    const parsedCred = JSON.parse(rawServiceAccount) as Record<string, string>;
    adminApp = initializeApp({
      credential: cert(parsedCred as Parameters<typeof cert>[0]),
      projectId: firebaseConfig.projectId,
    });
    adminFirestore = firebaseConfig.firestoreDatabaseId
      ? getFirestore(adminApp, firebaseConfig.firestoreDatabaseId)
      : getFirestore(adminApp);
    logBot('info', 'firebase_admin_firestore_enabled');
  } catch (err) {
    logBot('error', 'firebase_service_account_parse_failed', { error: (err as Error).message });
    adminApp = initializeApp({ projectId: firebaseConfig.projectId });
  }
} else {
  adminApp = initializeApp({ projectId: firebaseConfig.projectId });
}

const adminAuth = getAuth(adminApp);
const botStore = new BotStore({ firestore: adminFirestore });

// Safe constant-time comparison for webhook secret token
function safeCompareSecret(expected: string, provided: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Simple in-memory sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMin: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (bucket.count >= maxPerMin) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

interface AuthedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified: boolean;
    idToken: string;
  };
}

async function verifyAdminRequest(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization header.' });
    return;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Invalid Authorization token.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = decoded.email || '';
    const emailVerified = Boolean(decoded.email_verified);
    let isAuthorized = emailVerified && email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    if (!isAuthorized) {
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/admins/${encodeURIComponent(decoded.uid)}`;
      const checkResp = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
        signal: AbortSignal.timeout(8000),
      });
      if (checkResp.ok) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }
    req.user = { uid: decoded.uid, email, emailVerified, idToken };
    next();
  } catch {
    res.status(401).json({ error: 'Could not verify authentication token.' });
  }
}

// Secret-safe Telegram Bot API client with timeout & logging
async function telegramCall<T = unknown>(
  method: string,
  body?: Record<string, unknown>
): Promise<TelegramCallResult<T>> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured on the server.' };
  }
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`;
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await resp.json()) as TelegramCallResult<T>;
    if (!data.ok) {
      logBot('warn', 'telegram_api_error', {
        method,
        errorCode: data.error_code ?? resp.status,
        description: data.description || 'Unknown Telegram API error',
      });
    }
    return data;
  } catch (err) {
    const msg = (err as Error).message || 'Network failure';
    logBot('error', 'telegram_network_error', { method, error: msg });
    return { ok: false, description: 'Network error reaching Telegram Bot API.' };
  }
}

// Firestore REST parsing helpers with full pagination & clear error logging
interface FirestoreRestField {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  arrayValue?: { values?: FirestoreRestField[] };
}

interface FirestoreRestDoc {
  name?: string;
  fields?: Record<string, FirestoreRestField>;
}

function readRestString(fields: Record<string, FirestoreRestField>, key: string): string {
  return fields[key]?.stringValue ?? '';
}

function readRestNumber(fields: Record<string, FirestoreRestField>, key: string): number {
  const f = fields[key];
  if (!f) return 0;
  if (typeof f.doubleValue === 'number') return f.doubleValue;
  if (f.integerValue !== undefined) return Number(f.integerValue);
  return 0;
}

function readRestBool(fields: Record<string, FirestoreRestField>, key: string): boolean {
  return Boolean(fields[key]?.booleanValue);
}

function readRestStringArray(fields: Record<string, FirestoreRestField>, key: string): string[] {
  const values = fields[key]?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values.map((v) => v.stringValue || '').filter(Boolean);
}

function extractDocId(docObj: FirestoreRestDoc): string {
  if (!docObj.name) return '';
  const parts = docObj.name.split('/');
  return parts[parts.length - 1] || '';
}

async function fetchPublicCollection(
  collectionName: string,
  maxDocs = 300
): Promise<Array<{ id: string; fields: Record<string, FirestoreRestField> }>> {
  const results: Array<{ id: string; fields: Record<string, FirestoreRestField> }> = [];
  let pageToken = '';

  try {
    while (results.length < maxDocs) {
      const pageSize = Math.min(100, maxDocs - results.length);
      const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}?pageSize=${pageSize}&key=${firebaseConfig.apiKey}${tokenParam}`;
      const resp = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!resp.ok) {
        const bodyText = await resp.text().catch(() => '');
        logBot('error', 'firestore_rest_read_error', {
          collection: collectionName,
          status: resp.status,
          detail: bodyText.slice(0, 200),
        });
        break;
      }
      const data = (await resp.json()) as {
        documents?: FirestoreRestDoc[];
        nextPageToken?: string;
      };
      for (const d of data.documents || []) {
        results.push({ id: extractDocId(d), fields: d.fields || {} });
      }
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }
  } catch (err) {
    logBot('error', 'firestore_rest_exception', {
      collection: collectionName,
      error: (err as Error).message,
    });
  }
  return results;
}

async function loadPublicMovies(): Promise<PublicCatalogMovie[]> {
  const docs = await fetchPublicCollection('movies', 300);
  return docs
    .map(({ id: docId, fields: f }) => ({
      id: readRestString(f, 'id') || docId,
      code: readRestString(f, 'code'),
      titleUz: readRestString(f, 'titleUz'),
      titleRu: readRestString(f, 'titleRu'),
      descriptionUz: readRestString(f, 'descriptionUz'),
      descriptionRu: readRestString(f, 'descriptionRu'),
      releaseYear: readRestNumber(f, 'releaseYear'),
      durationMinutes: readRestNumber(f, 'durationMinutes'),
      language: readRestString(f, 'language'),
      categoryIds: readRestStringArray(f, 'categoryIds'),
      telegramPostUrl: readRestString(f, 'telegramPostUrl'),
      averageRating: readRestNumber(f, 'averageRating'),
      viewsCount: readRestNumber(f, 'viewsCount'),
    }))
    .filter((m) => m.id && isSafeTelegramUrl(m.telegramPostUrl));
}

async function loadPublicCategories(): Promise<PublicCategory[]> {
  const docs = await fetchPublicCollection('categories', 100);
  return docs
    .map(({ id: docId, fields: f }) => ({
      id: readRestString(f, 'id') || docId,
      slug: readRestString(f, 'slug') || docId,
      nameUz: readRestString(f, 'nameUz'),
      nameRu: readRestString(f, 'nameRu'),
      sortOrder: readRestNumber(f, 'sortOrder'),
    }))
    .filter((c) => c.id && (c.nameUz || c.nameRu))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

async function loadMandatoryChannels(): Promise<PublicMandatoryChannel[]> {
  const docs = await fetchPublicCollection('mandatory_channels', 50);
  return docs
    .map(({ id: docId, fields: f }) => ({
      id: readRestString(f, 'id') || docId,
      title: readRestString(f, 'title'),
      channelId: readRestString(f, 'channelId'),
      inviteUrl: readRestString(f, 'inviteUrl'),
      isEnabled: readRestBool(f, 'isEnabled'),
    }))
    .filter((c) => c.id && c.isEnabled && c.channelId);
}

let activeBotUsername = TELEGRAM_BOT_USERNAME;
let activeMode: 'webhook' | 'polling' | 'unconfigured' = 'unconfigured';
let pollingStopFlag = false;

const botDeps: BotDependencies = {
  store: botStore,
  appUrl: APP_URL,
  get botUsername() {
    return activeBotUsername;
  },
  telegramCall,
  loadMovies: loadPublicMovies,
  loadCategories: loadPublicCategories,
  loadMandatoryChannels,
  log: logBot,
};

// Startup Telegram Bot verification + webhook/polling recovery
async function configureBotCommands(): Promise<void> {
  await telegramCall('setMyCommands', {
    commands: [
      { command: 'start', description: 'Botni boshlash / Запустить бота' },
      { command: 'search', description: 'Kino qidirish / Поиск фильмов' },
      { command: 'categories', description: 'Kategoriyalar / Категории' },
      { command: 'top', description: 'Top filmlar / Топ фильмов' },
      { command: 'favorites', description: 'Saralanganlar / Избранное' },
      { command: 'profile', description: 'Profil / Профиль' },
      { command: 'lang', description: 'Til / Язык' },
    ],
  });
}

async function runPollingLoop(): Promise<void> {
  let offset = 0;
  let backoffMs = 1500;
  logBot('info', 'polling_started');

  while (!pollingStopFlag) {
    try {
      const resp = await telegramCall<TelegramUpdate[]>('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message', 'callback_query'],
      });
      if (!resp.ok || !Array.isArray(resp.result)) {
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(15_000, backoffMs * 2);
        continue;
      }
      backoffMs = 1500;
      for (const upd of resp.result) {
        if (typeof upd.update_id === 'number') {
          offset = Math.max(offset, upd.update_id + 1);
        }
        await handleTelegramUpdate(botDeps, upd);
      }
    } catch (err) {
      logBot('error', 'polling_loop_error', { error: (err as Error).message });
      await new Promise((r) => setTimeout(r, backoffMs));
      backoffMs = Math.min(15_000, backoffMs * 2);
    }
  }
}

async function initTelegramBotOnStartup(): Promise<void> {
  if (!TELEGRAM_BOT_TOKEN) {
    activeMode = 'unconfigured';
    logBot('warn', 'telegram_token_missing', {
      message: 'Set TELEGRAM_BOT_TOKEN in environment variables to enable the Telegram bot.',
    });
    return;
  }

  const me = await telegramCall<{ id: number; username: string; first_name: string }>('getMe');
  if (!me.ok || !me.result) {
    logBot('error', 'telegram_getme_failed', { error: me.description || 'Invalid bot token' });
    return;
  }
  activeBotUsername = me.result.username || activeBotUsername;
  logBot('info', 'telegram_bot_connected', {
    botId: me.result.id,
    username: activeBotUsername,
    storage: botStore.getStorageMode(),
  });

  await configureBotCommands();

  const targetWebhookUrl = APP_URL && isSafeHttpsUrl(APP_URL) ? `${APP_URL}/api/telegram/webhook` : '';
  const shouldPoll = TELEGRAM_MODE === 'polling';

  if (shouldPoll) {
    activeMode = 'polling';
    await telegramCall('deleteWebhook', { drop_pending_updates: false });
    void runPollingLoop();
    return;
  }

  if (targetWebhookUrl) {
    activeMode = 'webhook';
    if (TELEGRAM_WEBHOOK_SECRET_NORMALIZED) {
      logBot('warn', 'webhook_secret_normalized', {
        message:
          'TELEGRAM_WEBHOOK_SECRET contained characters outside [A-Za-z0-9_-] or exceeded 256 chars; using a deterministic SHA-256 hex digest for Telegram setWebhook and verification.',
      });
    }
    const info = await telegramCall<{ url?: string; pending_update_count?: number }>('getWebhookInfo');
    if (!info.ok || info.result?.url !== targetWebhookUrl) {
      const payload: Record<string, unknown> = {
        url: targetWebhookUrl,
        allowed_updates: ['message', 'callback_query'],
      };
      if (TELEGRAM_WEBHOOK_SECRET) {
        payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
      }
      const setResp = await telegramCall('setWebhook', payload);
      if (setResp.ok) {
        logBot('info', 'webhook_auto_configured', { webhookUrl: targetWebhookUrl });
      } else {
        logBot('error', 'webhook_auto_configure_failed', { error: setResp.description });
      }
    } else {
      logBot('info', 'webhook_already_configured', {
        webhookUrl: targetWebhookUrl,
        pendingUpdates: info.result?.pending_update_count ?? 0,
      });
    }
  } else {
    logBot('warn', 'webhook_url_missing', {
      message: 'Set APP_URL (HTTPS) or TELEGRAM_MODE=polling to receive Telegram updates.',
    });
  }
}

// Safe health endpoint for Render health checks
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    botConfigured: Boolean(TELEGRAM_BOT_TOKEN),
    botMode: activeMode,
    storageMode: botStore.getStorageMode(),
  });
});

// Admin: inspect live Telegram bot connection & webhook state
app.get('/api/telegram/status', rateLimit(30), verifyAdminRequest, async (_req: AuthedRequest, res: Response) => {
  if (!TELEGRAM_BOT_TOKEN) {
    res.json({
      configured: false,
      mode: activeMode,
      storageMode: botStore.getStorageMode(),
      webhookSecretConfigured: Boolean(TELEGRAM_WEBHOOK_SECRET),
      webhookSecretNormalized: TELEGRAM_WEBHOOK_SECRET_NORMALIZED,
      suggestedWebhookUrl: APP_URL ? `${APP_URL}/api/telegram/webhook` : '',
      message: 'Add TELEGRAM_BOT_TOKEN in server environment variables / Secrets panel to connect your bot.',
    });
    return;
  }
  try {
    const [me, webhookInfo, users] = await Promise.all([
      telegramCall<{ id: number; username: string; first_name: string }>('getMe'),
      telegramCall<{ url: string; pending_update_count: number; last_error_message?: string }>('getWebhookInfo'),
      botStore.listUsers(500),
    ]);
    res.json({
      configured: true,
      mode: activeMode,
      storageMode: botStore.getStorageMode(),
      registeredBotUsers: users.length,
      webhookSecretConfigured: Boolean(TELEGRAM_WEBHOOK_SECRET),
      webhookSecretNormalized: TELEGRAM_WEBHOOK_SECRET_NORMALIZED,
      bot: me.ok ? me.result : null,
      botError: me.ok ? null : me.description,
      webhook: webhookInfo.ok ? webhookInfo.result : null,
      suggestedWebhookUrl: APP_URL ? `${APP_URL}/api/telegram/webhook` : '',
    });
  } catch {
    res.status(502).json({ configured: true, error: 'Failed to reach Telegram Bot API.' });
  }
});

// Admin: view registered Telegram bot users
app.get('/api/telegram/users', rateLimit(20), verifyAdminRequest, async (_req: AuthedRequest, res: Response) => {
  const users = await botStore.listUsers(200);
  res.json({ ok: true, count: users.length, users });
});

// Admin: register Telegram webhook securely
const setupWebhookSchema = z.object({
  webhookUrl: z.string().url().refine((u) => u.startsWith('https://'), 'Webhook URL must use HTTPS.'),
});

app.post('/api/telegram/webhook/setup', rateLimit(10), verifyAdminRequest, async (req: AuthedRequest, res: Response) => {
  const parsed = setupWebhookSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid webhook URL.' });
    return;
  }
  if (!TELEGRAM_BOT_TOKEN) {
    res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' });
    return;
  }
  const payload: Record<string, unknown> = {
    url: parsed.data.webhookUrl,
    allowed_updates: ['message', 'callback_query'],
  };
  if (TELEGRAM_WEBHOOK_SECRET) {
    payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
  }
  const result = await telegramCall('setWebhook', payload);
  if (!result.ok) {
    res.status(400).json({ error: result.description || 'Telegram rejected setWebhook request.' });
    return;
  }
  activeMode = 'webhook';
  logBot('info', 'webhook_manual_setup_ok', { webhookUrl: parsed.data.webhookUrl });
  res.json({ ok: true, result });
});

// Admin: verify bot membership/admin rights in a mandatory channel
const verifyChannelSchema = z.object({
  channelId: z.string().min(2).max(128),
});

app.post('/api/telegram/verify-channel', rateLimit(20), verifyAdminRequest, async (req: AuthedRequest, res: Response) => {
  const parsed = verifyChannelSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid channel ID or username.' });
    return;
  }
  if (!TELEGRAM_BOT_TOKEN) {
    res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' });
    return;
  }
  const me = await telegramCall<{ id: number }>('getMe');
  if (!me.ok || !me.result?.id) {
    res.status(502).json({ error: me.description || 'Could not resolve bot identity.' });
    return;
  }
  const chatMember = await telegramCall<{ status: string }>('getChatMember', {
    chat_id: parsed.data.channelId,
    user_id: me.result.id,
  });
  if (!chatMember.ok) {
    res.status(400).json({ ok: false, error: chatMember.description || 'Bot cannot inspect this channel.' });
    return;
  }
  const isAdmin = chatMember.result?.status === 'administrator' || chatMember.result?.status === 'creator';
  res.json({ ok: true, status: chatMember.result?.status, isAdmin });
});

// Subscription check endpoint (real Telegram getChatMember)
const checkSubSchema = z.object({
  telegramUserId: z.number().int().positive(),
});

app.post('/api/telegram/check-subscription', rateLimit(30), async (req: Request, res: Response) => {
  const parsed = checkSubSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid numeric Telegram user ID required.' });
    return;
  }
  if (!TELEGRAM_BOT_TOKEN) {
    res.status(503).json({
      error: 'Telegram verification unavailable: TELEGRAM_BOT_TOKEN is not configured on the server.',
    });
    return;
  }
  try {
    const result = await checkUserSubscriptions(botDeps, parsed.data.telegramUserId);
    res.json(result);
  } catch {
    res.status(502).json({ error: 'Subscription check failed via Telegram API.' });
  }
});

// Admin: real Telegram broadcast to explicit numeric chat IDs
const broadcastSchema = z.object({
  messageText: z.string().min(1).max(3500),
  chatIds: z.array(z.string().regex(/^-?\d{5,20}$/)).min(1).max(200),
});

app.post('/api/telegram/broadcast', rateLimit(5), verifyAdminRequest, async (req: AuthedRequest, res: Response) => {
  const parsed = broadcastSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid broadcast payload.' });
    return;
  }
  if (!TELEGRAM_BOT_TOKEN) {
    res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' });
    return;
  }
  let sentCount = 0;
  let failedCount = 0;
  for (const chatId of parsed.data.chatIds) {
    const r = await telegramCall('sendMessage', {
      chat_id: chatId,
      text: parsed.data.messageText,
    });
    if (r.ok) sentCount += 1;
    else failedCount += 1;
  }
  res.json({ ok: true, sentCount, failedCount });
});

// Real Telegram webhook endpoint (fast ACK + deduplicated async execution + safe error logging)
app.post('/api/telegram/webhook', rateLimit(180), (req: Request, res: Response) => {
  if (TELEGRAM_WEBHOOK_SECRET) {
    const headerVal = req.headers['x-telegram-bot-api-secret-token'];
    const provided = typeof headerVal === 'string' ? headerVal : '';
    if (!provided || !safeCompareSecret(TELEGRAM_WEBHOOK_SECRET, provided)) {
      logBot('warn', 'webhook_secret_mismatch');
      res.status(401).json({ error: 'Invalid webhook secret token.' });
      return;
    }
  }

  const update = req.body as TelegramUpdate;
  res.status(200).json({ ok: true });

  if (!TELEGRAM_BOT_TOKEN) {
    logBot('warn', 'webhook_received_without_token', { updateId: update?.update_id });
    return;
  }

  void handleTelegramUpdate(botDeps, update).catch((err) => {
    logBot('error', 'webhook_async_failure', {
      updateId: update?.update_id,
      error: (err as Error).message,
    });
  });
});

// Graceful shutdown for Render restarts
process.on('SIGTERM', () => {
  pollingStopFlag = true;
  logBot('info', 'server_sigterm');
});
process.on('SIGINT', () => {
  pollingStopFlag = true;
  logBot('info', 'server_sigint');
});

// Mount Vite in dev or serve built assets in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    logBot('info', 'server_started', {
      port: PORT,
      env: isProd ? 'production' : 'development',
      storage: botStore.getStorageMode(),
      appUrlConfigured: Boolean(APP_URL),
    });
    void initTelegramBotOnStartup();
  });
}

startServer().catch((err) => {
  logBot('error', 'server_startup_failed', { error: (err as Error).message });
  process.exit(1);
});
