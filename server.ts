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
import { validateTelegramInitData } from './server/telegramAuth.ts';
import {
  checkUserSubscriptions,
  handleTelegramUpdate,
  isSafeHttpsUrl,
  isSafeTelegramUrl,
  type BotDependencies,
  type InlineButton,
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
const ADMIN_TELEGRAM_IDS = new Set(
  (process.env.ADMIN_TELEGRAM_IDS || '5729685293')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
);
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
app.use(express.json({ limit: '3mb' }));

const POSTERS_DIR = path.resolve(process.env.BOT_DATA_DIR || './data', 'posters');
try {
  fs.mkdirSync(POSTERS_DIR, { recursive: true });
} catch {
  // ignore mkdir errors at startup; handled on upload
}

function parseTelegramPostUrlStrict(rawUrl: string): { normalizedUrl: string; channelId: string; messageId: number } | null {
  const trimmed = (rawUrl || '').trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || (parsed.hostname !== 't.me' && parsed.hostname !== 'telegram.me')) {
    return null;
  }
  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 3 && segments[0] === 'c') {
    const numericChannel = segments[1];
    const messageId = Number(segments[2]);
    if (/^\d{5,20}$/.test(numericChannel) && Number.isInteger(messageId) && messageId > 0) {
      return {
        channelId: `-100${numericChannel}`,
        messageId,
        normalizedUrl: `https://t.me/c/${numericChannel}/${messageId}`,
      };
    }
    return null;
  }
  if (segments.length === 2) {
    const username = segments[0];
    const messageId = Number(segments[1]);
    if (/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(username) && Number.isInteger(messageId) && messageId > 0) {
      return {
        channelId: `@${username}`,
        messageId,
        normalizedUrl: `https://t.me/${username}/${messageId}`,
      };
    }
  }
  return null;
}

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

function combineAbortSignals(
  timeoutMs: number,
  external?: AbortSignal
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('The operation was aborted due to timeout')), timeoutMs);
  const onExternalAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) {
      controller.abort(external.reason);
    } else {
      external.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (external) external.removeEventListener('abort', onExternalAbort);
    },
  };
}

// Secret-safe Telegram Bot API client with timeout & logging
async function telegramCall<T = unknown>(
  method: string,
  body?: Record<string, unknown>,
  timeoutMs?: number,
  options?: { signal?: AbortSignal; quietErrorCodes?: number[] }
): Promise<TelegramCallResult<T>> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured on the server.' };
  }
  const pollSeconds =
    method === 'getUpdates' && typeof body?.timeout === 'number' && body.timeout > 0
      ? body.timeout
      : 0;
  const effectiveTimeoutMs = timeoutMs ?? (pollSeconds > 0 ? (pollSeconds + 15) * 1000 : 15_000);
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`;
  const { signal, cleanup } = combineAbortSignals(effectiveTimeoutMs, options?.signal);
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal,
    });
    const data = (await resp.json()) as TelegramCallResult<T>;
    if (!data.ok) {
      const code = data.error_code ?? resp.status;
      if (!options?.quietErrorCodes?.includes(code)) {
        logBot('warn', 'telegram_api_error', {
          method,
          errorCode: code,
          description: data.description || 'Unknown Telegram API error',
        });
      }
    }
    return data;
  } catch (err) {
    if (options?.signal?.aborted) {
      return { ok: false, description: 'Request aborted.' };
    }
    const msg = (err as Error).message || 'Network failure';
    logBot('error', 'telegram_network_error', { method, error: msg });
    return { ok: false, description: 'Network error reaching Telegram Bot API.' };
  } finally {
    cleanup();
  }
}

// Resolve welcome banner image from stable public/dist/src locations without bundling JPEG into tsx
const WELCOME_BANNER_CANDIDATES = [
  path.resolve(__dirname, 'public', 'filmplayx-welcome-banner.jpg'),
  path.resolve(__dirname, 'dist', 'filmplayx-welcome-banner.jpg'),
  path.resolve(__dirname, 'src', 'assets', 'images', 'filmplayx_welcome_banner_1797823304907.jpg'),
];

let cachedWelcomeBannerFileId: string | null = null;
let cachedWelcomeBannerBuffer: Buffer | null = null;

function readWelcomeBannerBuffer(): Buffer | null {
  if (cachedWelcomeBannerBuffer) return cachedWelcomeBannerBuffer;
  for (const candidate of WELCOME_BANNER_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) {
        const buf = fs.readFileSync(candidate);
        if (buf.length > 0) {
          cachedWelcomeBannerBuffer = buf;
          return buf;
        }
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function sendWelcomePhoto(
  chatId: number,
  caption: string,
  replyMarkup?: { inline_keyboard: InlineButton[][] }
): Promise<TelegramCallResult> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured on the server.' };
  }

  // Fast path: reuse cached Telegram file_id (works reliably on Android & iPhone)
  if (cachedWelcomeBannerFileId) {
    const cachedResp = await telegramCall('sendPhoto', {
      chat_id: chatId,
      photo: cachedWelcomeBannerFileId,
      caption,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    if (cachedResp.ok) return cachedResp;
    // Clear stale file_id and fall through to fresh multipart upload
    cachedWelcomeBannerFileId = null;
  }

  const bannerBuf = readWelcomeBannerBuffer();
  if (!bannerBuf) {
    logBot('error', 'welcome_banner_missing', { candidates: WELCOME_BANNER_CANDIDATES });
    return { ok: false, description: 'Welcome banner image not found on disk.' };
  }

  const form = new FormData();
  form.append('chat_id', String(chatId));
  form.append('caption', caption);
  if (replyMarkup) {
    form.append('reply_markup', JSON.stringify(replyMarkup));
  }
  form.append(
    'photo',
    new Blob([new Uint8Array(bannerBuf)], { type: 'image/jpeg' }),
    'filmplayx-welcome-banner.jpg'
  );

  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`;
  try {
    const resp = await fetch(url, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(25_000),
    });
    const data = (await resp.json()) as TelegramCallResult<{
      photo?: Array<{ file_id?: string }>;
    }>;
    if (!data.ok) {
      logBot('warn', 'telegram_api_error', {
        method: 'sendPhoto',
        errorCode: data.error_code ?? resp.status,
        description: data.description || 'Unknown sendPhoto error',
      });
      return data;
    }
    const sizes = data.result?.photo;
    const largestFileId = Array.isArray(sizes) ? sizes[sizes.length - 1]?.file_id : undefined;
    if (largestFileId) {
      cachedWelcomeBannerFileId = largestFileId;
      logBot('info', 'welcome_banner_file_id_cached');
    }
    return data;
  } catch (err) {
    logBot('error', 'telegram_network_error', {
      method: 'sendPhoto',
      error: (err as Error).message || 'Network failure',
    });
    return { ok: false, description: 'Network error uploading welcome banner.' };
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

async function loadMiniAppMovies() {
  const docs = await fetchPublicCollection('movies', 300);
  return docs
    .map(({ id: docId, fields: f }) => {
      const titleUz = readRestString(f, 'titleUz');
      const titleRu = readRestString(f, 'titleRu');
      return {
        id: readRestString(f, 'id') || docId,
        code: readRestString(f, 'code'),
        titleUz,
        titleRu,
        titleLowerUz: readRestString(f, 'titleLowerUz') || titleUz.toLowerCase(),
        titleLowerRu: readRestString(f, 'titleLowerRu') || titleRu.toLowerCase(),
        descriptionUz: readRestString(f, 'descriptionUz'),
        descriptionRu: readRestString(f, 'descriptionRu'),
        releaseYear: readRestNumber(f, 'releaseYear'),
        categoryIds: readRestStringArray(f, 'categoryIds'),
        durationMinutes: readRestNumber(f, 'durationMinutes'),
        language: readRestString(f, 'language'),
        quality: readRestString(f, 'quality'),
        posterUrl: readRestString(f, 'posterUrl'),
        telegramChannelId: readRestString(f, 'telegramChannelId'),
        telegramMessageId: readRestNumber(f, 'telegramMessageId'),
        telegramPostUrl: readRestString(f, 'telegramPostUrl'),
        isFeatured: readRestBool(f, 'isFeatured'),
        isPremiumOnly: readRestBool(f, 'isPremiumOnly'),
        viewsCount: readRestNumber(f, 'viewsCount'),
        telegramOpensCount: readRestNumber(f, 'telegramOpensCount'),
        searchHitsCount: readRestNumber(f, 'searchHitsCount'),
        ratingSum: readRestNumber(f, 'ratingSum'),
        ratingCount: readRestNumber(f, 'ratingCount'),
        averageRating: readRestNumber(f, 'averageRating'),
        createdAt: readRestString(f, 'createdAt'),
        updatedAt: readRestString(f, 'updatedAt'),
      };
    })
    .filter((m) => m.id && (m.titleUz || m.titleRu));
}

async function loadPublicCategories(): Promise<PublicCategory[]> {
  const docs = await fetchPublicCollection('categories', 100);
  return docs
    .map(({ id: docId, fields: f }) => ({
      id: readRestString(f, 'id') || docId,
      slug: readRestString(f, 'slug') || docId,
      nameUz: readRestString(f, 'nameUz'),
      nameRu: readRestString(f, 'nameRu'),
      isPremiumOnly: readRestBool(f, 'isPremiumOnly'),
      sortOrder: readRestNumber(f, 'sortOrder'),
      createdAt: readRestString(f, 'createdAt'),
      updatedAt: readRestString(f, 'updatedAt'),
    }))
    .filter((c) => c.id && (c.nameUz || c.nameRu))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

async function loadAllMandatoryChannels(): Promise<
  Array<PublicMandatoryChannel & { sortOrder: number; createdAt: string; updatedAt: string }>
> {
  const docs = await fetchPublicCollection('mandatory_channels', 100);
  return docs
    .map(({ id: docId, fields: f }) => {
      const rawType = readRestString(f, 'channelType');
      const channelType: PublicMandatoryChannel['channelType'] =
        rawType === 'private' || rawType === 'join_request' || rawType === 'public'
          ? rawType
          : 'public';
      return {
        id: readRestString(f, 'id') || docId,
        title: readRestString(f, 'title'),
        channelId: readRestString(f, 'channelId'),
        username: readRestString(f, 'username') || undefined,
        inviteUrl: readRestString(f, 'inviteUrl'),
        channelType,
        isEnabled: readRestBool(f, 'isEnabled'),
        sortOrder: readRestNumber(f, 'sortOrder'),
        createdAt: readRestString(f, 'createdAt'),
        updatedAt: readRestString(f, 'updatedAt'),
      };
    })
    .filter((c) => c.id && c.channelId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

async function loadMandatoryChannels(): Promise<PublicMandatoryChannel[]> {
  const all = await loadAllMandatoryChannels();
  return all.filter((c) => c.isEnabled);
}

function isAdminTelegramUser(userId: number): boolean {
  if (!Number.isInteger(userId) || userId <= 0) return false;
  return ADMIN_TELEGRAM_IDS.has(String(userId));
}

let activeBotUsername = TELEGRAM_BOT_USERNAME;
let activeMode: 'webhook' | 'polling' | 'unconfigured' = 'unconfigured';
let pollingStopFlag = false;
let pollingRunning = false;
let activePollingAbort: AbortController | null = null;
let pollingConflictCount = 0;

function stopPollingLoop(): void {
  pollingStopFlag = true;
  if (activePollingAbort) {
    activePollingAbort.abort();
    activePollingAbort = null;
  }
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (!ms || ms <= 0 || signal?.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

const botDeps: BotDependencies = {
  store: botStore,
  appUrl: APP_URL,
  get botUsername() {
    return activeBotUsername;
  },
  isAdminUser: isAdminTelegramUser,
  telegramCall,
  sendWelcomePhoto,
  loadMovies: loadPublicMovies,
  loadCategories: loadPublicCategories,
  loadMandatoryChannels,
  log: logBot,
};

// Startup Telegram Bot verification + command registration
async function configureBotCommands(): Promise<void> {
  const commands = [
    { command: 'start', description: 'FILMPLAYX — Filmlar olamiga kirish' },
    { command: 'admin', description: 'Admin panel (faqat administrator)' },
  ];

  const defaultCmdResp = await telegramCall('setMyCommands', { commands });
  const privateCmdResp = await telegramCall('setMyCommands', {
    commands,
    scope: { type: 'all_private_chats' },
  });

  if (defaultCmdResp.ok && privateCmdResp.ok) {
    logBot('info', 'bot_commands_registered', { commands: commands.map((c) => c.command) });
  } else {
    logBot('warn', 'bot_commands_register_partial', {
      defaultOk: defaultCmdResp.ok,
      privateOk: privateCmdResp.ok,
      defaultError: defaultCmdResp.description,
      privateError: privateCmdResp.description,
    });
  }

  if (APP_URL && isSafeHttpsUrl(APP_URL)) {
    const menuResp = await telegramCall('setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'FILMPLAYX',
        web_app: { url: APP_URL },
      },
    });
    if (menuResp.ok) {
      logBot('info', 'miniapp_menu_button_configured', { appUrl: APP_URL });
    } else {
      logBot('warn', 'miniapp_menu_button_failed', { error: menuResp.description });
    }
  }
}

async function runPollingLoop(): Promise<void> {
  if (pollingRunning) {
    logBot('info', 'polling_already_running_skipped');
    return;
  }
  pollingStopFlag = false;
  pollingRunning = true;
  pollingConflictCount = 0;
  const controller = new AbortController();
  activePollingAbort = controller;

  let offset = 0;
  let backoffMs = 1500;
  logBot('info', 'polling_started');

  try {
    while (!pollingStopFlag && !controller.signal.aborted) {
      try {
        const resp = await telegramCall<TelegramUpdate[]>(
          'getUpdates',
          {
            offset,
            timeout: 25,
            allowed_updates: ['message', 'callback_query', 'chat_join_request', 'chat_member'],
          },
          undefined,
          { signal: controller.signal, quietErrorCodes: [409] }
        );

        if (pollingStopFlag || controller.signal.aborted) {
          break;
        }

        if (!resp.ok || !Array.isArray(resp.result)) {
          if (resp.error_code === 409) {
            const desc = resp.description || 'Conflict';
            if (/webhook is active/i.test(desc)) {
              activeMode = 'webhook';
              logBot('warn', 'polling_stopped_webhook_active', { description: desc });
              break;
            }
            pollingConflictCount += 1;
            const conflictBackoffMs =
              Math.min(60_000, 5_000 * Math.pow(2, Math.min(4, pollingConflictCount - 1))) +
              Math.floor(Math.random() * 1000);
            if (pollingConflictCount === 1) {
              logBot('info', 'polling_conflict_retrying', {
                retryInMs: conflictBackoffMs,
                description: desc,
              });
            } else if (pollingConflictCount === 3) {
              logBot('warn', 'polling_conflict_other_instance', {
                conflictCount: pollingConflictCount,
                retryInMs: conflictBackoffMs,
                message:
                  'Another bot instance is actively polling this token. Stop duplicate instances or use TELEGRAM_MODE=webhook.',
              });
            }
            await sleepAbortable(conflictBackoffMs, controller.signal);
            continue;
          }
          await sleepAbortable(backoffMs, controller.signal);
          backoffMs = Math.min(15_000, backoffMs * 2);
          continue;
        }

        if (pollingConflictCount > 0) {
          logBot('info', 'polling_conflict_recovered', { previousConflicts: pollingConflictCount });
          pollingConflictCount = 0;
        }
        backoffMs = 1500;
        for (const upd of resp.result) {
          if (typeof upd.update_id === 'number') {
            offset = Math.max(offset, upd.update_id + 1);
          }
          await handleTelegramUpdate(botDeps, upd);
        }
      } catch (err) {
        if (pollingStopFlag || controller.signal.aborted) break;
        logBot('error', 'polling_loop_error', { error: (err as Error).message });
        await sleepAbortable(backoffMs, controller.signal);
        backoffMs = Math.min(15_000, backoffMs * 2);
      }
    }
  } finally {
    pollingRunning = false;
    if (activePollingAbort === controller) {
      activePollingAbort = null;
    }
    logBot('info', 'polling_stopped');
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
    stopPollingLoop();
    activeMode = 'polling';
    await telegramCall('deleteWebhook', { drop_pending_updates: false });
    void runPollingLoop();
    return;
  }

  if (targetWebhookUrl) {
    stopPollingLoop();
    activeMode = 'webhook';
    if (TELEGRAM_WEBHOOK_SECRET_NORMALIZED) {
      logBot('warn', 'webhook_secret_normalized', {
        message:
          'TELEGRAM_WEBHOOK_SECRET contained characters outside [A-Za-z0-9_-] or exceeded 256 chars; using a deterministic SHA-256 hex digest for Telegram setWebhook and verification.',
      });
    }
    const requiredUpdates = ['message', 'callback_query', 'chat_join_request', 'chat_member'];
    const info = await telegramCall<{
      url?: string;
      pending_update_count?: number;
      allowed_updates?: string[];
      last_error_message?: string;
    }>('getWebhookInfo');
    const existingAllowed = new Set(info.result?.allowed_updates || []);
    const hasAllUpdates = requiredUpdates.every((u) => existingAllowed.has(u));

    if (!info.ok || info.result?.url !== targetWebhookUrl || !hasAllUpdates) {
      const payload: Record<string, unknown> = {
        url: targetWebhookUrl,
        allowed_updates: requiredUpdates,
      };
      if (TELEGRAM_WEBHOOK_SECRET) {
        payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
      }
      const setResp = await telegramCall('setWebhook', payload);
      if (setResp.ok) {
        logBot('info', 'webhook_auto_configured', {
          webhookUrl: targetWebhookUrl,
          allowedUpdates: requiredUpdates,
        });
      } else {
        logBot('error', 'webhook_auto_configure_failed', { error: setResp.description });
      }
    } else {
      logBot('info', 'webhook_already_configured', {
        webhookUrl: targetWebhookUrl,
        pendingUpdates: info.result?.pending_update_count ?? 0,
        ...(info.result?.last_error_message ? { lastError: info.result.last_error_message } : {}),
      });
    }
  } else {
    logBot('warn', 'webhook_url_missing', {
      message: 'Set APP_URL (HTTPS) or TELEGRAM_MODE=polling to receive Telegram updates.',
    });
  }
}

// Safe health endpoint for Render health checks & public bot launch link
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    botConfigured: Boolean(TELEGRAM_BOT_TOKEN),
    botMode: activeMode,
    botUsername: activeBotUsername || '',
    storageMode: botStore.getStorageMode(),
  });
});

// Serve uploaded movie posters safely (no path traversal, strict extension whitelist)
app.get('/api/posters/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]{4,80}\.(jpg|png|webp)$/.test(filename)) {
    res.status(400).end();
    return;
  }
  const fullPath = path.resolve(POSTERS_DIR, filename);
  if (!fullPath.startsWith(POSTERS_DIR + path.sep) || !fs.existsSync(fullPath)) {
    res.status(404).end();
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(fullPath);
});

// Admin: upload a movie poster image (validates MIME + magic bytes + 1.5MB max size)
const uploadPosterSchema = z.object({
  dataUrl: z.string().min(32).max(2_200_000),
});

interface TelegramAdminRequest extends Request {
  telegramAdmin?: {
    id: number;
    first_name: string;
    username?: string;
  };
}

function verifyTelegramAdminRequest(req: TelegramAdminRequest, res: Response, next: NextFunction): void {
  const initData = typeof req.body?.initData === 'string' ? req.body.initData : '';
  if (!initData) {
    res.status(401).json({ ok: false, error: 'Missing Telegram initData.' });
    return;
  }
  if (!TELEGRAM_BOT_TOKEN) {
    res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN is not configured on the server.' });
    return;
  }
  const verified = validateTelegramInitData(initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    logBot('warn', 'miniapp_admin_initdata_rejected', { reason: verified.error });
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  if (!isAdminTelegramUser(verified.user.id)) {
    logBot('warn', 'miniapp_admin_access_denied', { userId: verified.user.id });
    res.status(403).json({ ok: false, error: '⛔ Sizda administrator huquqi yo‘q.' });
    return;
  }
  req.telegramAdmin = {
    id: verified.user.id,
    first_name: verified.user.first_name,
    username: verified.user.username,
  };
  next();
}

function verifyWebOrTelegramAdmin(req: AuthedRequest & TelegramAdminRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    void verifyAdminRequest(req, res, next);
    return;
  }
  verifyTelegramAdminRequest(req, res, next);
}

app.post('/api/admin/upload-poster', rateLimit(30), verifyWebOrTelegramAdmin, (req: AuthedRequest & TelegramAdminRequest, res: Response) => {
  const parsed = uploadPosterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid image payload.' });
    return;
  }
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(parsed.data.dataUrl.trim());
  if (!match) {
    res.status(400).json({ ok: false, error: 'Only JPEG, PNG, or WebP images are supported.' });
    return;
  }
  const mime = match[1];
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 16 || buf.length > 1_500_000) {
    res.status(400).json({ ok: false, error: 'Image size must be under 1.5 MB.' });
    return;
  }
  // Verify file magic bytes match declared image MIME type
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  if ((mime === 'image/jpeg' && !isJpeg) || (mime === 'image/png' && !isPng) || (mime === 'image/webp' && !isWebp)) {
    res.status(400).json({ ok: false, error: 'Uploaded file content does not match image type.' });
    return;
  }
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const filename = `poster_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
  try {
    fs.mkdirSync(POSTERS_DIR, { recursive: true });
    fs.writeFileSync(path.join(POSTERS_DIR, filename), buf);
    const relativeUrl = `/api/posters/${filename}`;
    res.json({ ok: true, url: relativeUrl, filename });
  } catch (err) {
    logBot('error', 'poster_upload_failed', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Could not save poster image on server.' });
  }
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
    allowed_updates: ['message', 'callback_query', 'chat_join_request', 'chat_member'],
  };
  if (TELEGRAM_WEBHOOK_SECRET) {
    payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
  }
  const result = await telegramCall('setWebhook', payload);
  if (!result.ok) {
    res.status(400).json({ error: result.description || 'Telegram rejected setWebhook request.' });
    return;
  }
  stopPollingLoop();
  activeMode = 'webhook';
  logBot('info', 'webhook_manual_setup_ok', { webhookUrl: parsed.data.webhookUrl });
  res.json({ ok: true, result });
});

// Admin: verify bot membership/admin rights and diagnostics in a mandatory channel
const verifyChannelSchema = z.object({
  channelId: z.string().min(2).max(128),
});

app.post('/api/telegram/verify-channel', rateLimit(25), verifyAdminRequest, async (req: AuthedRequest, res: Response) => {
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
  const [chatMember, chatInfo, memberCountResp] = await Promise.all([
    telegramCall<{ status: string; can_invite_users?: boolean }>('getChatMember', {
      chat_id: parsed.data.channelId,
      user_id: me.result.id,
    }),
    telegramCall<{ id: number; title?: string; username?: string; type?: string }>('getChat', {
      chat_id: parsed.data.channelId,
    }),
    telegramCall<number>('getChatMemberCount', {
      chat_id: parsed.data.channelId,
    }),
  ]);
  if (!chatMember.ok) {
    res.status(400).json({ ok: false, error: chatMember.description || 'Bot cannot inspect this channel.' });
    return;
  }
  const isAdmin = chatMember.result?.status === 'administrator' || chatMember.result?.status === 'creator';
  res.json({
    ok: true,
    status: chatMember.result?.status,
    isAdmin,
    canInviteUsers: Boolean(chatMember.result?.can_invite_users),
    chatTitle: chatInfo.ok ? chatInfo.result?.title || '' : '',
    chatType: chatInfo.ok ? chatInfo.result?.type || '' : '',
    chatUsername: chatInfo.ok ? chatInfo.result?.username || '' : '',
    memberCount: memberCountResp.ok && typeof memberCountResp.result === 'number' ? memberCountResp.result : null,
    checkedAt: new Date().toISOString(),
  });
});

// Admin: mandatory subscription & Telegram user statistics
app.get('/api/telegram/channel-stats', rateLimit(30), verifyAdminRequest, async (_req: AuthedRequest, res: Response) => {
  try {
    const [stats, channels, pendingJoinRequests] = await Promise.all([
      botStore.getSubscriptionStats(),
      loadMandatoryChannels(),
      botStore.getPendingJoinRequestCount(),
    ]);
    res.json({
      ok: true,
      ...stats,
      enabledChannelsCount: channels.length,
      pendingJoinRequests,
    });
  } catch (err) {
    logBot('error', 'channel_stats_failed', { error: (err as Error).message });
    res.status(500).json({ error: 'Could not compute channel statistics.' });
  }
});

// Admin: grant or revoke Premium on a Telegram Mini App user record
const botPremiumSchema = z.object({
  telegramUserId: z.number().int().positive(),
  isPremium: z.boolean(),
  durationDays: z.number().int().min(1).max(3650).optional(),
});

app.post('/api/telegram/users/premium', rateLimit(20), verifyAdminRequest, async (req: AuthedRequest, res: Response) => {
  const parsed = botPremiumSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid payload.' });
    return;
  }
  const existing = await botStore.getUser(parsed.data.telegramUserId);
  if (!existing) {
    res.status(404).json({ error: 'Telegram user not found.' });
    return;
  }
  let premiumUntil = '';
  if (parsed.data.isPremium) {
    const baseMs =
      existing.premiumUntil && new Date(existing.premiumUntil).getTime() > Date.now()
        ? new Date(existing.premiumUntil).getTime()
        : Date.now();
    const days = parsed.data.durationDays || 30;
    premiumUntil = new Date(baseMs + days * 86_400_000).toISOString();
  }
  const updated = await botStore.setPremiumStatus(
    parsed.data.telegramUserId,
    parsed.data.isPremium,
    premiumUntil
  );
  res.json({ ok: true, user: updated });
});

// ================== TELEGRAM MINI APP SECURE API ==================
const miniAppInitSchema = z.object({
  initData: z.string().min(1).max(8192),
});

function formatPublicMiniAppUser(user: NonNullable<Awaited<ReturnType<BotStore['getUser']>>>) {
  return {
    telegramId: user.telegramId,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    language: user.language,
    hasSelectedLanguage: user.hasSelectedLanguage,
    favoriteMovieIds: user.favoriteMovieIds,
    ratings: user.ratings || {},
    searchHistory: user.searchHistory || [],
    referralCount: user.referralCount,
    isVerifiedMember: user.isVerifiedMember,
    isPremium: Boolean(
      user.isPremium && (!user.premiumUntil || new Date(user.premiumUntil).getTime() > Date.now())
    ),
    premiumUntil: user.premiumUntil || '',
    joinedAt: user.joinedAt,
  };
}

// 1. Authenticate Telegram Mini App session + register user + check mandatory subscriptions
app.post('/api/miniapp/session', rateLimit(60), async (req: Request, res: Response) => {
  const parsed = miniAppInitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Missing Telegram initData.' });
    return;
  }
  if (!TELEGRAM_BOT_TOKEN) {
    res.status(503).json({
      ok: false,
      error: 'TELEGRAM_BOT_TOKEN is not configured on the server.',
    });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    logBot('warn', 'miniapp_initdata_rejected', { reason: verified.error });
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }

  try {
    const { user, isNew } = await botStore.upsertUserOnActivity({
      telegramUserId: verified.user.id,
      chatId: verified.user.id,
      firstName: verified.user.first_name,
      lastName: verified.user.last_name,
      username: verified.user.username,
      languageCode: verified.user.language_code,
      referralParam: verified.startParam?.startsWith('ref_')
        ? verified.startParam.slice(4)
        : verified.startParam,
    });

    const sub = await checkUserSubscriptions(botDeps, verified.user.id);
    const refreshed = (await botStore.getUser(verified.user.id)) || user;

    logBot('info', 'miniapp_session_verified', {
      userId: verified.user.id,
      isNew,
      subscribedAll: sub.subscribedAll,
      missingCount: sub.missing.length,
    });

    res.json({
      ok: true,
      isNew,
      user: {
        ...formatPublicMiniAppUser(refreshed),
        isAdmin: ADMIN_TELEGRAM_IDS.has(String(verified.user.id)),
      },
      subscription: {
        subscribedAll: sub.subscribedAll,
        hasPendingRequest: sub.hasPendingRequest,
        missing: sub.missing.map((ch) => ({
          id: ch.id,
          title: ch.title,
          channelId: ch.channelId,
          inviteUrl: ch.inviteUrl,
          channelType: ch.channelType || 'public',
          status: ch.status,
        })),
        checked: sub.checked,
        hasConfigErrors: sub.configErrors.length > 0,
      },
      catalogAllowed: true,
    });
  } catch (err) {
    logBot('error', 'miniapp_session_error', { error: (err as Error).message });
    res.status(502).json({ ok: false, error: 'Temporary error verifying Telegram session.' });
  }
});

// 2. Re-verify mandatory channel subscriptions (server-side live getChatMember)
app.post('/api/miniapp/verify-subscription', rateLimit(40), async (req: Request, res: Response) => {
  const parsed = miniAppInitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Missing Telegram initData.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  try {
    const sub = await checkUserSubscriptions(botDeps, verified.user.id);
    res.json({
      ok: true,
      subscribedAll: sub.subscribedAll,
      hasPendingRequest: sub.hasPendingRequest,
      missing: sub.missing.map((ch) => ({
        id: ch.id,
        title: ch.title,
        channelId: ch.channelId,
        inviteUrl: ch.inviteUrl,
        channelType: ch.channelType || 'public',
        status: ch.status,
      })),
      checked: sub.checked,
      hasConfigErrors: sub.configErrors.length > 0,
      catalogAllowed: true,
    });
  } catch (err) {
    logBot('error', 'miniapp_sub_check_error', { error: (err as Error).message });
    res.status(502).json({ ok: false, error: 'Could not verify subscriptions right now.' });
  }
});

// 3. Persist Mini App language preference
const miniAppProfileSchema = z.object({
  initData: z.string().min(1).max(8192),
  language: z.enum(['uz', 'ru']),
});

app.post('/api/miniapp/profile', rateLimit(40), async (req: Request, res: Response) => {
  const parsed = miniAppProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid profile update.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  const updated = await botStore.setLanguage(verified.user.id, parsed.data.language);
  res.json({ ok: true, user: updated ? formatPublicMiniAppUser(updated) : null });
});

// 4. Add/remove favorite movie (requires valid initData + active subscription)
const miniAppFavSchema = z.object({
  initData: z.string().min(1).max(8192),
  movieId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  action: z.enum(['add', 'remove']),
});

app.post('/api/miniapp/favorites', rateLimit(60), async (req: Request, res: Response) => {
  const parsed = miniAppFavSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid favorite payload.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  const sub = await checkUserSubscriptions(botDeps, verified.user.id);
  if (!sub.subscribedAll) {
    res.status(403).json({ ok: false, error: 'Mandatory channel subscription required.' });
    return;
  }
  const updated =
    parsed.data.action === 'add'
      ? await botStore.addFavorite(verified.user.id, parsed.data.movieId)
      : await botStore.removeFavorite(verified.user.id, parsed.data.movieId);
  res.json({ ok: true, favoriteMovieIds: updated?.favoriteMovieIds || [] });
});

// 5. Submit 1-5 star movie rating from Mini App (requires valid initData + active subscription)
const miniAppRatingSchema = z.object({
  initData: z.string().min(1).max(8192),
  movieId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  stars: z.number().int().min(1).max(5),
});

app.post('/api/miniapp/ratings', rateLimit(40), async (req: Request, res: Response) => {
  const parsed = miniAppRatingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid rating payload.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  const sub = await checkUserSubscriptions(botDeps, verified.user.id);
  if (!sub.subscribedAll) {
    res.status(403).json({ ok: false, error: 'Mandatory channel subscription required.' });
    return;
  }
  const updated = await botStore.setUserRating(
    verified.user.id,
    parsed.data.movieId,
    parsed.data.stars
  );
  res.json({ ok: true, ratings: updated?.ratings || {} });
});

// 6. Save Mini App search history entry
const miniAppSearchSchema = z.object({
  initData: z.string().min(1).max(8192),
  query: z.string().min(1).max(120),
  searchType: z.enum(['title', 'code']),
});

app.post('/api/miniapp/search-history', rateLimit(60), async (req: Request, res: Response) => {
  const parsed = miniAppSearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid search history entry.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  await botStore.addSearchHistory(verified.user.id, parsed.data.query, parsed.data.searchType);
  res.json({ ok: true });
});

// 7. Mini App catalog loader (verifies initData; strips direct Telegram post URLs so users cannot bypass the /watch subscription gate)
app.post('/api/miniapp/movies', rateLimit(60), async (req: Request, res: Response) => {
  const parsed = miniAppInitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Missing Telegram initData.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  try {
    const [rawMovies, categories] = await Promise.all([loadMiniAppMovies(), loadPublicCategories()]);
    const movies = rawMovies.map(({ telegramPostUrl: _u, telegramChannelId: _c, telegramMessageId: _m, ...safeMovie }) => ({
      ...safeMovie,
      telegramChannelId: '',
      telegramMessageId: 0,
      telegramPostUrl: '',
    }));
    res.json({ ok: true, movies, categories });
  } catch (err) {
    logBot('error', 'miniapp_movies_error', { error: (err as Error).message });
    res.status(502).json({ ok: false, error: 'Could not load movie catalog right now.' });
  }
});

// 8. Protected watch endpoint (verifies initData + live subscription + exact per-movie Telegram post URL)
const miniAppWatchSchema = z.object({
  initData: z.string().min(1).max(8192),
  movieId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
});

app.post('/api/miniapp/watch', rateLimit(60), async (req: Request, res: Response) => {
  const parsed = miniAppWatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid watch request.' });
    return;
  }
  const verified = validateTelegramInitData(parsed.data.initData, TELEGRAM_BOT_TOKEN);
  if (!verified.ok) {
    res.status(401).json({ ok: false, error: verified.error });
    return;
  }
  try {
    const sub = await checkUserSubscriptions(botDeps, verified.user.id);
    if (!sub.subscribedAll) {
      res.status(403).json({
        ok: false,
        error: sub.hasPendingRequest
          ? '⏳ Arizangiz ko‘rib chiqilmoqda. Kanal administratori tasdiqlashini kuting.'
          : 'Filmni tomosha qilish uchun barcha majburiy kanallarga obuna bo‘ling.',
        hasPendingRequest: sub.hasPendingRequest,
        missing: sub.missing.map((ch) => ({
          id: ch.id,
          title: ch.title,
          channelId: ch.channelId,
          inviteUrl: ch.inviteUrl,
          channelType: ch.channelType || 'public',
          status: ch.status,
        })),
        hasConfigErrors: sub.configErrors.length > 0,
      });
      return;
    }

    const movies = await loadMiniAppMovies();
    const movie = movies.find((m) => m.id === parsed.data.movieId);
    if (!movie) {
      res.status(404).json({ ok: false, error: 'Film topilmadi / Фильм не найден.' });
      return;
    }

    const parsedPost = parseTelegramPostUrlStrict(movie.telegramPostUrl);
    if (!parsedPost) {
      res.status(422).json({
        ok: false,
        error: 'Ushbu film uchun toʻgʻri Telegram post havolasi kiritilmagan / Для этого фильма не указана корректная ссылка на пост в Telegram.',
      });
      return;
    }

    res.json({
      ok: true,
      movieId: movie.id,
      url: parsedPost.normalizedUrl,
    });
  } catch (err) {
    logBot('error', 'miniapp_watch_error', { error: (err as Error).message });
    res.status(502).json({ ok: false, error: 'Temporary error verifying movie link.' });
  }
});

// ================== TELEGRAM MINI APP ADMIN API (backend-verified initData + ADMIN_TELEGRAM_IDS) ==================
function isSafePosterUrlValue(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  if (/^\/api\/posters\/[a-zA-Z0-9_-]{4,80}\.(jpg|png|webp)$/.test(trimmed)) return true;
  if (/^\/src\/assets\/[a-zA-Z0-9_./-]{1,200}$/.test(trimmed) && !trimmed.includes('..')) return true;
  return isSafeHttpsUrl(trimmed);
}

function sanitizeDocId(raw: string, prefix: string): string {
  const clean = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 100);
  if (clean.length >= 2) return clean;
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function requireAdminDb(res: Response): Firestore | null {
  if (!adminFirestore) {
    res.status(503).json({
      ok: false,
      error: 'Serverda Firestore Admin ulanishi mavjud emas (FIREBASE_SERVICE_ACCOUNT_JSON).',
    });
    return null;
  }
  return adminFirestore;
}

// 1. Admin overview (movies, categories, ALL channels including disabled, bot stats)
app.post('/api/miniapp/admin/overview', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  try {
    const [movies, categories, channels, users, pendingJoinRequests, webhookInfo] = await Promise.all([
      loadMiniAppMovies(),
      loadPublicCategories(),
      loadAllMandatoryChannels(),
      botStore.listUsers(500),
      botStore.getPendingJoinRequestCount(),
      TELEGRAM_BOT_TOKEN
        ? telegramCall<{ url?: string; pending_update_count?: number; last_error_message?: string }>('getWebhookInfo')
        : Promise.resolve(null),
    ]);

    res.json({
      ok: true,
      adminUserId: req.telegramAdmin?.id,
      movies,
      categories,
      channels,
      stats: {
        moviesCount: movies.length,
        categoriesCount: categories.length,
        enabledChannelsCount: channels.filter((c) => c.isEnabled).length,
        totalChannelsCount: channels.length,
        registeredUsersCount: users.length,
        pendingJoinRequests,
        botMode: activeMode,
        botUsername: activeBotUsername || '',
        storageMode: botStore.getStorageMode(),
        firestoreAdminReady: Boolean(adminFirestore),
        webhookUrl: webhookInfo && webhookInfo.ok ? webhookInfo.result?.url || '' : '',
        webhookPendingUpdates: webhookInfo && webhookInfo.ok ? webhookInfo.result?.pending_update_count ?? 0 : 0,
        webhookLastError: webhookInfo && webhookInfo.ok ? webhookInfo.result?.last_error_message || '' : '',
      },
    });
  } catch (err) {
    logBot('error', 'miniapp_admin_overview_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Admin maʼlumotlarini yuklashda xatolik yuz berdi.' });
  }
});

// 2. Save (create or update) a movie
const miniAppAdminMovieSchema = z.object({
  initData: z.string().min(1).max(8192),
  id: z.string().max(128).optional(),
  code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9-]+$/),
  titleUz: z.string().trim().min(1).max(180),
  titleRu: z.string().trim().min(1).max(180).optional(),
  descriptionUz: z.string().trim().min(1).max(3000),
  descriptionRu: z.string().trim().min(1).max(3000).optional(),
  releaseYear: z.coerce.number().int().min(1900).max(2035),
  durationMinutes: z.coerce.number().int().min(1).max(1200).optional(),
  language: z.string().trim().min(1).max(60).optional(),
  quality: z.string().trim().max(40).optional(),
  categoryIds: z.array(z.string().min(1).max(128)).max(10).optional(),
  posterUrl: z.string().trim().max(600).optional(),
  telegramPostUrl: z.string().trim().min(10).max(300),
  isFeatured: z.boolean().optional(),
  isPremiumOnly: z.boolean().optional(),
});

app.post('/api/miniapp/admin/movies/save', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminMovieSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Film maʼlumotlari notoʻgʻri.' });
    return;
  }
  const d = parsed.data;
  const posterUrl = (d.posterUrl || '').trim();
  if (!isSafePosterUrlValue(posterUrl)) {
    res.status(400).json({ ok: false, error: 'Poster havolasi notoʻgʻri (HTTPS yoki yuklangan rasm boʻlishi kerak).' });
    return;
  }
  const parsedPost = parseTelegramPostUrlStrict(d.telegramPostUrl);
  if (!parsedPost) {
    res.status(400).json({ ok: false, error: 'Toʻgʻri Telegram post havolasini kiriting (masalan: https://t.me/kanal/123).' });
    return;
  }

  try {
    const id = d.id && d.id.trim() ? sanitizeDocId(d.id, 'mv') : sanitizeDocId('', 'mv');
    const ref = db.collection('movies').doc(id);
    const existingSnap = await ref.get();
    const existingData = existingSnap.exists ? (existingSnap.data() as Record<string, unknown>) : null;
    const now = new Date().toISOString();

    const titleRu = d.titleRu?.trim() || d.titleUz;
    const descriptionRu = d.descriptionRu?.trim() || d.descriptionUz;
    const movieDoc = {
      id,
      code: d.code.toUpperCase(),
      titleUz: d.titleUz,
      titleRu,
      titleLowerUz: d.titleUz.toLowerCase(),
      titleLowerRu: titleRu.toLowerCase(),
      descriptionUz: d.descriptionUz,
      descriptionRu,
      releaseYear: d.releaseYear,
      categoryIds: d.categoryIds || [],
      durationMinutes: d.durationMinutes || 100,
      language: d.language?.trim() || "O'zbekcha",
      quality: d.quality?.trim() || '',
      posterUrl,
      telegramChannelId: parsedPost.channelId,
      telegramMessageId: parsedPost.messageId,
      telegramPostUrl: parsedPost.normalizedUrl,
      isFeatured: Boolean(d.isFeatured),
      isPremiumOnly: Boolean(d.isPremiumOnly),
      viewsCount: typeof existingData?.viewsCount === 'number' ? existingData.viewsCount : 0,
      telegramOpensCount: typeof existingData?.telegramOpensCount === 'number' ? existingData.telegramOpensCount : 0,
      searchHitsCount: typeof existingData?.searchHitsCount === 'number' ? existingData.searchHitsCount : 0,
      ratingSum: typeof existingData?.ratingSum === 'number' ? existingData.ratingSum : 0,
      ratingCount: typeof existingData?.ratingCount === 'number' ? existingData.ratingCount : 0,
      averageRating: typeof existingData?.averageRating === 'number' ? existingData.averageRating : 0,
      createdAt: typeof existingData?.createdAt === 'string' ? existingData.createdAt : now,
      updatedAt: now,
    };

    await ref.set(movieDoc);
    logBot('info', 'miniapp_admin_movie_saved', { adminId: req.telegramAdmin?.id, movieId: id });
    res.json({ ok: true, movie: movieDoc });
  } catch (err) {
    logBot('error', 'miniapp_admin_movie_save_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Filmni bazaga saqlab boʻlmadi.' });
  }
});

// 3. Delete a movie
const miniAppAdminDeleteSchema = z.object({
  initData: z.string().min(1).max(8192),
  id: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
});

app.post('/api/miniapp/admin/movies/delete', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminDeleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid movie ID.' });
    return;
  }
  try {
    await db.collection('movies').doc(parsed.data.id).delete();
    logBot('info', 'miniapp_admin_movie_deleted', { adminId: req.telegramAdmin?.id, movieId: parsed.data.id });
    res.json({ ok: true, id: parsed.data.id });
  } catch (err) {
    logBot('error', 'miniapp_admin_movie_delete_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Filmni oʻchirib boʻlmadi.' });
  }
});

// 4. Save (create or update) a category
const miniAppAdminCategorySchema = z.object({
  initData: z.string().min(1).max(8192),
  id: z.string().max(128).optional(),
  slug: z.string().trim().min(1).max(64).regex(/^[a-z0-9-]+$/),
  nameUz: z.string().trim().min(1).max(80),
  nameRu: z.string().trim().min(1).max(80).optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
});

app.post('/api/miniapp/admin/categories/save', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Kategoriya maʼlumotlari notoʻgʻri.' });
    return;
  }
  const d = parsed.data;
  try {
    const id = d.id && d.id.trim() ? sanitizeDocId(d.id, 'cat') : sanitizeDocId(d.slug, 'cat');
    const ref = db.collection('categories').doc(id);
    const existingSnap = await ref.get();
    const existingData = existingSnap.exists ? (existingSnap.data() as Record<string, unknown>) : null;
    const now = new Date().toISOString();

    const categoryDoc = {
      id,
      slug: d.slug,
      nameUz: d.nameUz,
      nameRu: d.nameRu?.trim() || d.nameUz,
      isPremiumOnly: Boolean(existingData?.isPremiumOnly),
      sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : 10,
      createdAt: typeof existingData?.createdAt === 'string' ? existingData.createdAt : now,
      updatedAt: now,
    };

    await ref.set(categoryDoc);
    logBot('info', 'miniapp_admin_category_saved', { adminId: req.telegramAdmin?.id, categoryId: id });
    res.json({ ok: true, category: categoryDoc });
  } catch (err) {
    logBot('error', 'miniapp_admin_category_save_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Kategoriyani saqlab boʻlmadi.' });
  }
});

// 5. Delete a category
app.post('/api/miniapp/admin/categories/delete', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminDeleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid category ID.' });
    return;
  }
  try {
    await db.collection('categories').doc(parsed.data.id).delete();
    logBot('info', 'miniapp_admin_category_deleted', { adminId: req.telegramAdmin?.id, categoryId: parsed.data.id });
    res.json({ ok: true, id: parsed.data.id });
  } catch (err) {
    logBot('error', 'miniapp_admin_category_delete_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Kategoriyani oʻchirib boʻlmadi.' });
  }
});

// 6. Save (create or update) a mandatory channel
const miniAppAdminChannelSchema = z.object({
  initData: z.string().min(1).max(8192),
  id: z.string().max(128).optional(),
  title: z.string().trim().min(1).max(120),
  channelId: z.string().trim().min(2).max(128),
  inviteUrl: z.string().trim().min(12).max(300),
  channelType: z.enum(['public', 'private', 'join_request']).optional(),
  isEnabled: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional(),
});

app.post('/api/miniapp/admin/channels/save', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminChannelSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Kanal maʼlumotlari notoʻgʻri.' });
    return;
  }
  const d = parsed.data;
  if (!isSafeTelegramUrl(d.inviteUrl)) {
    res.status(400).json({ ok: false, error: 'Invite havola https://t.me/... koʻrinishida boʻlishi kerak.' });
    return;
  }

  try {
    const id = d.id && d.id.trim() ? sanitizeDocId(d.id, 'ch') : sanitizeDocId('', 'ch');
    const ref = db.collection('mandatory_channels').doc(id);
    const existingSnap = await ref.get();
    const existingData = existingSnap.exists ? (existingSnap.data() as Record<string, unknown>) : null;
    const now = new Date().toISOString();
    const cleanChannelId = d.channelId.trim();
    const derivedUsername = cleanChannelId.startsWith('@') ? cleanChannelId.slice(1) : undefined;

    const channelDoc: Record<string, unknown> = {
      id,
      title: d.title,
      channelId: cleanChannelId,
      inviteUrl: d.inviteUrl.trim(),
      channelType: d.channelType || 'public',
      isEnabled: typeof d.isEnabled === 'boolean' ? d.isEnabled : true,
      sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : 10,
      createdAt: typeof existingData?.createdAt === 'string' ? existingData.createdAt : now,
      updatedAt: now,
    };
    if (derivedUsername) {
      channelDoc.username = derivedUsername;
    }

    await ref.set(channelDoc);
    logBot('info', 'miniapp_admin_channel_saved', { adminId: req.telegramAdmin?.id, channelId: id });
    res.json({ ok: true, channel: channelDoc });
  } catch (err) {
    logBot('error', 'miniapp_admin_channel_save_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Kanalni saqlab boʻlmadi.' });
  }
});

// 7. Toggle channel enabled state
const miniAppAdminToggleSchema = z.object({
  initData: z.string().min(1).max(8192),
  id: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_-]+$/),
  isEnabled: z.boolean(),
});

app.post('/api/miniapp/admin/channels/toggle', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminToggleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid toggle payload.' });
    return;
  }
  try {
    const ref = db.collection('mandatory_channels').doc(parsed.data.id);
    await ref.update({
      isEnabled: parsed.data.isEnabled,
      updatedAt: new Date().toISOString(),
    });
    res.json({ ok: true, id: parsed.data.id, isEnabled: parsed.data.isEnabled });
  } catch (err) {
    logBot('error', 'miniapp_admin_channel_toggle_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Kanal holatini yangilab boʻlmadi.' });
  }
});

// 8. Delete a mandatory channel
app.post('/api/miniapp/admin/channels/delete', rateLimit(40), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const db = requireAdminDb(res);
  if (!db) return;

  const parsed = miniAppAdminDeleteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid channel ID.' });
    return;
  }
  try {
    await db.collection('mandatory_channels').doc(parsed.data.id).delete();
    logBot('info', 'miniapp_admin_channel_deleted', { adminId: req.telegramAdmin?.id, channelId: parsed.data.id });
    res.json({ ok: true, id: parsed.data.id });
  } catch (err) {
    logBot('error', 'miniapp_admin_channel_delete_error', { error: (err as Error).message });
    res.status(500).json({ ok: false, error: 'Kanalni oʻchirib boʻlmadi.' });
  }
});

// 9. Verify bot admin status inside a mandatory channel
const miniAppAdminVerifyChannelSchema = z.object({
  initData: z.string().min(1).max(8192),
  channelId: z.string().min(2).max(128),
});

app.post('/api/miniapp/admin/channels/verify', rateLimit(30), verifyTelegramAdminRequest, async (req: TelegramAdminRequest, res: Response) => {
  const parsed = miniAppAdminVerifyChannelSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Kanal ID yoki @username notoʻgʻri.' });
    return;
  }
  const me = await telegramCall<{ id: number }>('getMe');
  if (!me.ok || !me.result?.id) {
    res.status(502).json({ ok: false, error: me.description || 'Bot identity failed.' });
    return;
  }
  const [chatMember, chatInfo, memberCountResp] = await Promise.all([
    telegramCall<{ status: string; can_invite_users?: boolean }>('getChatMember', {
      chat_id: parsed.data.channelId,
      user_id: me.result.id,
    }),
    telegramCall<{ id: number; title?: string; username?: string; type?: string }>('getChat', {
      chat_id: parsed.data.channelId,
    }),
    telegramCall<number>('getChatMemberCount', {
      chat_id: parsed.data.channelId,
    }),
  ]);
  if (!chatMember.ok) {
    res.status(400).json({ ok: false, error: chatMember.description || 'Bot ushbu kanalni tekshira olmaydi.' });
    return;
  }
  const isBotAdmin = chatMember.result?.status === 'administrator' || chatMember.result?.status === 'creator';
  res.json({
    ok: true,
    status: chatMember.result?.status,
    isAdmin: isBotAdmin,
    canInviteUsers: Boolean(chatMember.result?.can_invite_users),
    chatTitle: chatInfo.ok ? chatInfo.result?.title || '' : '',
    chatUsername: chatInfo.ok ? chatInfo.result?.username || '' : '',
    memberCount: memberCountResp.ok && typeof memberCountResp.result === 'number' ? memberCountResp.result : null,
  });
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

  const msgText = (update?.message?.text || '').trim();
  const cmdName = msgText.startsWith('/') ? msgText.split(/\s+/)[0].slice(0, 32) : '';
  logBot('info', 'webhook_update_received', {
    updateId: update?.update_id,
    chatType: update?.message?.chat?.type || (update?.callback_query ? 'callback' : update?.chat_join_request ? 'join_request' : update?.chat_member ? 'chat_member' : 'other'),
    ...(cmdName ? { command: cmdName } : {}),
  });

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

// Graceful shutdown for restarts (aborts long-polling immediately to avoid 409 conflicts)
let httpServer: ReturnType<typeof app.listen> | null = null;
let isShuttingDown = false;
function gracefulShutdown(signal: string): void {
  if (isShuttingDown) return;
  isShuttingDown = true;
  stopPollingLoop();
  logBot('info', `server_${signal.toLowerCase()}`);
  if (httpServer) {
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  } else {
    process.exit(0);
  }
}
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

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

  httpServer = app.listen(PORT, '0.0.0.0', () => {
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
