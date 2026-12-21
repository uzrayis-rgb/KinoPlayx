import dotenv from 'dotenv';
dotenv.config();

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { BotStore } from './server/botStore.ts';
import {
  DEFAULT_UZBEK_CATEGORIES,
  type BotAdminDeps,
  type BotSettingsRecord,
  type MovieChannelRecord,
} from './server/botAdmin.ts';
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
const ADMIN_TELEGRAM_IDS = new Set(
  (process.env.ADMIN_TELEGRAM_IDS || '5729685293')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
);
const APP_URL = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/$/, '');

function redactSecrets(value: string): string {
  let out = value;
  if (TELEGRAM_BOT_TOKEN) out = out.split(TELEGRAM_BOT_TOKEN).join('[REDACTED_TOKEN]');
  if (RAW_TELEGRAM_WEBHOOK_SECRET) out = out.split(RAW_TELEGRAM_WEBHOOK_SECRET).join('[REDACTED_SECRET]');
  if (TELEGRAM_WEBHOOK_SECRET) out = out.split(TELEGRAM_WEBHOOK_SECRET).join('[REDACTED_SECRET]');
  return out;
}

function logBot(level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>): void {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    scope: 'FILMPLAYX-BOT',
    level,
    event,
    ...(meta || {}),
  });
  const safe = redactSecrets(entry);
  if (level === 'error') console.error(safe);
  else if (level === 'warn') console.warn(safe);
  else console.log(safe);
}

// Initialize Firebase Admin Firestore
type FirestoreAuthMode = 'service-account' | 'adc' | 'unconfigured';
interface FirestoreDiag {
  configured: boolean;
  connected: boolean;
  mode: FirestoreAuthMode;
  projectId: string;
  databaseId: string;
  errorCode?: string;
  errorMessage?: string;
  lastCheckedAt?: string;
}

const FIRESTORE_DB_ID =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? firebaseConfig.firestoreDatabaseId
    : '';

function parseServiceAccountFromEnv(): Record<string, unknown> | null {
  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    process.env.FIREBASE_ADMIN_CREDENTIALS,
  ];
  for (const rawInput of candidates) {
    let raw = (rawInput || '').trim();
    if (!raw) continue;
    // Strip wrapping single/double quotes when pasted from .env/Render UI
    if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
      raw = raw.slice(1, -1).trim();
    }
    // Support base64-encoded service account JSON
    let jsonText = raw;
    if (!jsonText.startsWith('{')) {
      try {
        const decoded = Buffer.from(raw, 'base64').toString('utf8').trim();
        if (decoded.startsWith('{')) jsonText = decoded;
      } catch {
        // leave as-is to surface parse error below
      }
    }
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      if (typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return parsed;
      }
      throw new Error('Service account JSON is missing project_id, client_email, or private_key.');
    } catch (err) {
      logBot('error', 'firebase_service_account_parse_failed', { error: (err as Error).message });
      return null;
    }
  }
  return null;
}

let adminFirestore: Firestore | null = null;
const firestoreDiag: FirestoreDiag = {
  configured: false,
  connected: false,
  mode: 'unconfigured',
  projectId: firebaseConfig.projectId,
  databaseId: FIRESTORE_DB_ID || '(default)',
};

const parsedServiceAccount = parseServiceAccountFromEnv();
const hasAdcPath = Boolean((process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim());

let adminApp;
if (getApps().length) {
  adminApp = getApp();
  if (parsedServiceAccount || hasAdcPath) {
    adminFirestore = FIRESTORE_DB_ID ? getFirestore(adminApp, FIRESTORE_DB_ID) : getFirestore(adminApp);
    firestoreDiag.configured = true;
    firestoreDiag.mode = parsedServiceAccount ? 'service-account' : 'adc';
  }
} else if (parsedServiceAccount) {
  try {
    adminApp = initializeApp({
      credential: cert(parsedServiceAccount as Parameters<typeof cert>[0]),
      projectId: firebaseConfig.projectId,
    });
    adminFirestore = FIRESTORE_DB_ID ? getFirestore(adminApp, FIRESTORE_DB_ID) : getFirestore(adminApp);
    firestoreDiag.configured = true;
    firestoreDiag.mode = 'service-account';
    logBot('info', 'firebase_admin_firestore_enabled', {
      mode: 'service-account',
      projectId: firebaseConfig.projectId,
      databaseId: FIRESTORE_DB_ID || '(default)',
    });
  } catch (err) {
    firestoreDiag.errorCode = 'INIT_ERROR';
    firestoreDiag.errorMessage = (err as Error).message;
    logBot('error', 'firebase_admin_init_failed', { error: (err as Error).message });
    adminApp = initializeApp({ projectId: firebaseConfig.projectId });
  }
} else if (hasAdcPath) {
  try {
    adminApp = initializeApp({ projectId: firebaseConfig.projectId });
    adminFirestore = FIRESTORE_DB_ID ? getFirestore(adminApp, FIRESTORE_DB_ID) : getFirestore(adminApp);
    firestoreDiag.configured = true;
    firestoreDiag.mode = 'adc';
    logBot('info', 'firebase_admin_firestore_enabled', {
      mode: 'adc',
      projectId: firebaseConfig.projectId,
      databaseId: FIRESTORE_DB_ID || '(default)',
    });
  } catch (err) {
    firestoreDiag.errorCode = 'INIT_ERROR';
    firestoreDiag.errorMessage = (err as Error).message;
    logBot('error', 'firebase_admin_adc_init_failed', { error: (err as Error).message });
    adminApp = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  }
} else {
  adminApp = initializeApp({ projectId: firebaseConfig.projectId });
  firestoreDiag.errorCode = 'MISSING_CREDENTIALS';
  firestoreDiag.errorMessage =
    'FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS is not configured on this server.';
  logBot('warn', 'firebase_admin_unconfigured', {
    projectId: firebaseConfig.projectId,
    databaseId: FIRESTORE_DB_ID || '(default)',
  });
}

function extractFirestoreErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return 'UNKNOWN';
  const e = err as { code?: unknown; message?: unknown };
  const raw = e.code !== undefined ? String(e.code) : '';
  const msg = typeof e.message === 'string' ? e.message : '';
  if (raw === '7' || /PERMISSION_DENIED/i.test(msg) || /insufficient permissions/i.test(msg)) return 'PERMISSION_DENIED';
  if (raw === '5' || /NOT_FOUND/i.test(msg)) return 'NOT_FOUND';
  if (raw === '8' || /RESOURCE_EXHAUSTED|Quota exceeded/i.test(msg)) return 'QUOTA_EXCEEDED';
  if (raw === '16' || /UNAUTHENTICATED/i.test(msg)) return 'UNAUTHENTICATED';
  return raw || 'UNKNOWN';
}

function formatFirestoreWriteError(err: unknown, fallbackUz: string): string {
  const code = extractFirestoreErrorCode(err);
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  firestoreDiag.connected = false;
  firestoreDiag.errorCode = code;
  firestoreDiag.errorMessage = rawMsg.slice(0, 240);
  firestoreDiag.lastCheckedAt = new Date().toISOString();

  if (code === 'PERMISSION_DENIED') {
    return 'Firestore ruxsat xatosi (PERMISSION_DENIED). Server service account’ga Firestore (roles/datastore.user) ruxsati berilmagan.';
  }
  if (code === 'UNAUTHENTICATED') {
    return 'Firestore autentifikatsiya xatosi (UNAUTHENTICATED). FIREBASE_SERVICE_ACCOUNT_JSON kalitini tekshiring.';
  }
  if (code === 'NOT_FOUND') {
    return `Firestore bazasi topilmadi (NOT_FOUND): ${FIRESTORE_DB_ID || '(default)'}.`;
  }
  if (code === 'QUOTA_EXHAUSTED') {
    return 'Firestore kunlik kvotasi tugadi. Kvota Tinch okeani vaqti bilan yarim tunda yangilanadi.';
  }
  return `${fallbackUz} (${code})`;
}

function getFirestoreUnavailableMessage(): string {
  if (firestoreDiag.errorCode === 'MISSING_CREDENTIALS') {
    return 'Firestore Admin sozlanmagan: serverda FIREBASE_SERVICE_ACCOUNT_JSON o‘rnatilmagan.';
  }
  if (firestoreDiag.errorCode === 'INIT_ERROR') {
    return 'Firestore Admin ishga tushmadi: service account JSON noto‘g‘ri.';
  }
  return 'Firestore Admin sozlanmagan.';
}

async function verifyAdminFirestoreConnection(): Promise<void> {
  if (!adminFirestore) {
    firestoreDiag.connected = false;
    firestoreDiag.lastCheckedAt = new Date().toISOString();
    return;
  }
  try {
    await adminFirestore.collection('admin_settings').doc('global').get();
    firestoreDiag.connected = true;
    firestoreDiag.errorCode = undefined;
    firestoreDiag.errorMessage = undefined;
    firestoreDiag.lastCheckedAt = new Date().toISOString();
    logBot('info', 'firebase_admin_connection_verified', {
      projectId: firebaseConfig.projectId,
      databaseId: FIRESTORE_DB_ID || '(default)',
      mode: firestoreDiag.mode,
    });
  } catch (err) {
    const code = extractFirestoreErrorCode(err);
    firestoreDiag.connected = false;
    firestoreDiag.errorCode = code;
    firestoreDiag.errorMessage = (err as Error).message?.slice(0, 240);
    firestoreDiag.lastCheckedAt = new Date().toISOString();
    logBot('error', 'firebase_admin_connection_failed', {
      code,
      projectId: firebaseConfig.projectId,
      databaseId: FIRESTORE_DB_ID || '(default)',
      error: (err as Error).message,
    });
  }
}

const botStore = new BotStore({ firestore: adminFirestore });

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
  // handled on upload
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
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

function combineAbortSignals(
  timeoutMs: number,
  external?: AbortSignal
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('The operation was aborted due to timeout')), timeoutMs);
  const onExternalAbort = () => controller.abort(external?.reason);
  if (external) {
    if (external.aborted) controller.abort(external.reason);
    else external.addEventListener('abort', onExternalAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      if (external) external.removeEventListener('abort', onExternalAbort);
    },
  };
}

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
    logBot('error', 'telegram_network_error', { method, error: (err as Error).message || 'Network failure' });
    return { ok: false, description: 'Network error reaching Telegram Bot API.' };
  } finally {
    cleanup();
  }
}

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
      // try next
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
  if (cachedWelcomeBannerFileId) {
    const cachedResp = await telegramCall('sendPhoto', {
      chat_id: chatId,
      photo: cachedWelcomeBannerFileId,
      caption,
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
    if (cachedResp.ok) return cachedResp;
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
  if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup));
  form.append('photo', new Blob([new Uint8Array(bannerBuf)], { type: 'image/jpeg' }), 'filmplayx-welcome-banner.jpg');

  try {
    const resp = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(25_000),
    });
    const data = (await resp.json()) as TelegramCallResult<{ photo?: Array<{ file_id?: string }> }>;
    if (data.ok) {
      const sizes = data.result?.photo;
      const largest = Array.isArray(sizes) ? sizes[sizes.length - 1]?.file_id : undefined;
      if (largest) cachedWelcomeBannerFileId = largest;
    }
    return data;
  } catch (err) {
    logBot('error', 'telegram_network_error', { method: 'sendPhoto', error: (err as Error).message });
    return { ok: false, description: 'Network error uploading welcome banner.' };
  }
}

async function sendMoviePosterPhoto(
  chatId: number,
  posterUrl: string,
  caption: string,
  replyMarkup?: { inline_keyboard: InlineButton[][] }
): Promise<TelegramCallResult> {
  if (!TELEGRAM_BOT_TOKEN) return { ok: false, description: 'Bot token missing' };
  const trimmed = (posterUrl || '').trim();
  if (!trimmed) return { ok: false, description: 'Empty poster URL' };

  // Local uploaded poster stored in POSTERS_DIR
  if (trimmed.startsWith('/api/posters/')) {
    const filename = path.basename(trimmed);
    if (!/^[a-zA-Z0-9_-]{4,80}\.(jpg|png|webp)$/.test(filename)) {
      return { ok: false, description: 'Invalid poster filename' };
    }
    const fullPath = path.resolve(POSTERS_DIR, filename);
    if (!fullPath.startsWith(POSTERS_DIR + path.sep) || !fs.existsSync(fullPath)) {
      return { ok: false, description: 'Poster file missing on disk' };
    }
    const ext = path.extname(filename).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const buf = fs.readFileSync(fullPath);
    const form = new FormData();
    form.append('chat_id', String(chatId));
    form.append('caption', caption.slice(0, 1020));
    if (replyMarkup) form.append('reply_markup', JSON.stringify(replyMarkup));
    form.append('photo', new Blob([new Uint8Array(buf)], { type: mime }), filename);
    try {
      const resp = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendPhoto`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(20_000),
      });
      return (await resp.json()) as TelegramCallResult;
    } catch (err) {
      return { ok: false, description: (err as Error).message };
    }
  }

  // External HTTPS poster URL
  if (isSafeHttpsUrl(trimmed)) {
    return telegramCall('sendPhoto', {
      chat_id: chatId,
      photo: trimmed,
      caption: caption.slice(0, 1020),
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  }

  return { ok: false, description: 'Unsupported poster URL' };
}

// Firestore REST parsing helpers (used when reading public collections)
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
  const dbId = FIRESTORE_DB_ID || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${dbId}/documents:runQuery?key=${firebaseConfig.apiKey}`;
  try {
    // Firestore Enterprise Edition rejects unauthenticated REST GET collection lists with 403,
    // whereas POST :runQuery enforces `allow list: if true;` properly.
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collectionName }],
          limit: Math.min(500, Math.max(1, maxDocs)),
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!resp.ok) {
      logBot('error', 'firestore_rest_read_error', { collection: collectionName, status: resp.status });
      return results;
    }
    const rows = (await resp.json()) as Array<{ document?: FirestoreRestDoc }>;
    for (const row of rows) {
      if (row.document) {
        results.push({ id: extractDocId(row.document), fields: row.document.fields || {} });
      }
    }
  } catch (err) {
    logBot('error', 'firestore_rest_exception', { collection: collectionName, error: (err as Error).message });
  }
  return results;
}

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback;
}

function asNum(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function asStrArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
}

function normalizeChannelKey(channelId: string): string {
  const c = (channelId || '').trim();
  if (c.startsWith('@')) return c.toLowerCase();
  if (/^https?:\/\/(t\.me|telegram\.me)\/([A-Za-z0-9_]+)\/?$/i.test(c)) {
    const m = c.match(/^https?:\/\/(?:t\.me|telegram\.me)\/([A-Za-z0-9_]+)\/?$/i);
    if (m && m[1]) return `@${m[1].toLowerCase()}`;
  }
  return c.toLowerCase();
}

async function loadBotCatalogMovies(): Promise<Array<PublicCatalogMovie & {
  titleLowerUz: string;
  telegramChannelId: string;
  telegramMessageId: number;
  posterUrl: string;
}>> {
  if (adminFirestore) {
    try {
      const snap = await adminFirestore.collection('movies').limit(500).get();
      firestoreDiag.connected = true;
      firestoreDiag.errorCode = undefined;
      firestoreDiag.errorMessage = undefined;
      return snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const titleUz = asStr(data.titleUz);
          const titleRu = asStr(data.titleRu);
          const editorialRating = asNum(data.editorialRating);
          return {
            id: asStr(data.id) || d.id,
            code: asStr(data.code),
            titleUz,
            titleRu,
            titleLowerUz: asStr(data.titleLowerUz) || titleUz.toLowerCase(),
            descriptionUz: asStr(data.descriptionUz),
            descriptionRu: asStr(data.descriptionRu),
            releaseYear: asNum(data.releaseYear),
            durationMinutes: asNum(data.durationMinutes),
            language: asStr(data.language),
            quality: asStr(data.quality),
            editorialRating: editorialRating > 0 ? editorialRating : undefined,
            movieChannelDocId: asStr(data.movieChannelDocId) || undefined,
            categoryIds: asStrArr(data.categoryIds),
            posterUrl: asStr(data.posterUrl),
            telegramChannelId: asStr(data.telegramChannelId),
            telegramMessageId: asNum(data.telegramMessageId),
            telegramPostUrl: asStr(data.telegramPostUrl),
            telegramVideoFileId: asStr(data.telegramVideoFileId) || undefined,
            deliveryMode: (asStr(data.deliveryMode) === 'bot_video'
              ? 'bot_video'
              : 'channel_post') as 'channel_post' | 'bot_video',
            averageRating: asNum(data.averageRating),
            ratingCount: asNum(data.ratingCount),
            viewsCount: asNum(data.viewsCount),
            telegramOpensCount: asNum(data.telegramOpensCount),
            createdAt: asStr(data.createdAt),
          };
        })
        .filter((m) => m.id && (m.titleUz || m.titleRu));
    } catch (err) {
      logBot('warn', 'load_movies_admin_fallback_rest', {
        code: extractFirestoreErrorCode(err),
        error: (err as Error).message,
      });
    }
  }
  const docs = await fetchPublicCollection('movies', 500);
  return docs
    .map(({ id: docId, fields: f }) => {
      const titleUz = readRestString(f, 'titleUz');
      const titleRu = readRestString(f, 'titleRu');
      const editorialRating = readRestNumber(f, 'editorialRating');
      return {
        id: readRestString(f, 'id') || docId,
        code: readRestString(f, 'code'),
        titleUz,
        titleRu,
        titleLowerUz: readRestString(f, 'titleLowerUz') || titleUz.toLowerCase(),
        descriptionUz: readRestString(f, 'descriptionUz'),
        descriptionRu: readRestString(f, 'descriptionRu'),
        releaseYear: readRestNumber(f, 'releaseYear'),
        durationMinutes: readRestNumber(f, 'durationMinutes'),
        language: readRestString(f, 'language'),
        quality: readRestString(f, 'quality'),
        editorialRating: editorialRating > 0 ? editorialRating : undefined,
        movieChannelDocId: readRestString(f, 'movieChannelDocId') || undefined,
        categoryIds: readRestStringArray(f, 'categoryIds'),
        posterUrl: readRestString(f, 'posterUrl'),
        telegramChannelId: readRestString(f, 'telegramChannelId'),
        telegramMessageId: readRestNumber(f, 'telegramMessageId'),
        telegramPostUrl: readRestString(f, 'telegramPostUrl'),
        telegramVideoFileId: readRestString(f, 'telegramVideoFileId') || undefined,
        deliveryMode: (readRestString(f, 'deliveryMode') === 'bot_video'
          ? 'bot_video'
          : 'channel_post') as 'channel_post' | 'bot_video',
        averageRating: readRestNumber(f, 'averageRating'),
        ratingCount: readRestNumber(f, 'ratingCount'),
        viewsCount: readRestNumber(f, 'viewsCount'),
        telegramOpensCount: readRestNumber(f, 'telegramOpensCount'),
        createdAt: readRestString(f, 'createdAt'),
      };
    })
    .filter((m) => m.id && (m.titleUz || m.titleRu));
}

async function loadPublicCategories(): Promise<PublicCategory[]> {
  if (adminFirestore) {
    try {
      const snap = await adminFirestore.collection('categories').limit(100).get();
      return snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: asStr(data.id) || d.id,
            slug: asStr(data.slug) || d.id,
            nameUz: asStr(data.nameUz),
            nameRu: asStr(data.nameRu),
            sortOrder: asNum(data.sortOrder),
          };
        })
        .filter((c) => c.id && (c.nameUz || c.nameRu))
        .sort((a, b) => a.sortOrder - b.sortOrder);
    } catch (err) {
      logBot('warn', 'load_categories_admin_fallback_rest', {
        code: extractFirestoreErrorCode(err),
        error: (err as Error).message,
      });
    }
  }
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

async function loadMovieChannelsAdmin(): Promise<MovieChannelRecord[]> {
  if (!adminFirestore) return [];
  try {
    const snap = await adminFirestore.collection('movie_channels').get();
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: String(data.id || d.id),
          title: String(data.title || ''),
          channelId: String(data.channelId || ''),
          username: typeof data.username === 'string' ? data.username : undefined,
          inviteUrl: typeof data.inviteUrl === 'string' ? data.inviteUrl : undefined,
          channelType: (data.channelType === 'private' ? 'private' : 'public') as 'public' | 'private',
          categoryId: typeof data.categoryId === 'string' ? data.categoryId : undefined,
          isActive: data.isActive !== false,
          isDefault: Boolean(data.isDefault),
          isMandatory: Boolean(data.isMandatory),
          memberCount: typeof data.memberCount === 'number' ? data.memberCount : undefined,
          botIsAdmin: typeof data.botIsAdmin === 'boolean' ? data.botIsAdmin : undefined,
          detectedStatus: typeof data.detectedStatus === 'string' ? data.detectedStatus : undefined,
          verificationNote: typeof data.verificationNote === 'string' ? data.verificationNote : undefined,
          lastCheckedAt: typeof data.lastCheckedAt === 'string' ? data.lastCheckedAt : undefined,
          createdAt: typeof data.createdAt === 'string' ? data.createdAt : undefined,
          updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
        };
      })
      .filter((c) => c.id && c.channelId)
      .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)) || (a.title || '').localeCompare(b.title || ''));
  } catch (err) {
    logBot('error', 'load_movie_channels_error', { error: (err as Error).message });
    return [];
  }
}

async function loadAllMandatoryChannels(): Promise<
  Array<PublicMandatoryChannel & { sortOrder: number; createdAt: string; updatedAt: string }>
> {
  if (adminFirestore) {
    try {
      const snap = await adminFirestore.collection('mandatory_channels').limit(100).get();
      return snap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const rawType = asStr(data.channelType);
          const channelType: PublicMandatoryChannel['channelType'] =
            rawType === 'private' || rawType === 'join_request' || rawType === 'public'
              ? rawType
              : 'public';
          return {
            id: asStr(data.id) || d.id,
            title: asStr(data.title),
            channelId: asStr(data.channelId),
            username: asStr(data.username) || undefined,
            inviteUrl: asStr(data.inviteUrl),
            channelType,
            isEnabled: Boolean(data.isEnabled),
            sortOrder: asNum(data.sortOrder),
            createdAt: asStr(data.createdAt),
            updatedAt: asStr(data.updatedAt),
          };
        })
        .filter((c) => c.id && c.channelId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
    } catch (err) {
      logBot('warn', 'load_mandatory_channels_admin_fallback_rest', {
        code: extractFirestoreErrorCode(err),
        error: (err as Error).message,
      });
    }
  }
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
  return (await loadAllMandatoryChannels()).filter((c) => c.isEnabled);
}

function slugifyUz(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || `cat-${Date.now().toString(36)}`
  );
}

function isMainAdminTelegramUser(userId: number): boolean {
  return Number.isInteger(userId) && userId > 0 && ADMIN_TELEGRAM_IDS.has(String(userId));
}

async function isAdminTelegramUser(userId: number): Promise<boolean> {
  if (isMainAdminTelegramUser(userId)) return true;
  if (!Number.isInteger(userId) || userId <= 0) return false;
  return botStore.isStoredBotAdmin(userId);
}

async function downloadTelegramPhotoToDisk(
  fileId: string
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!TELEGRAM_BOT_TOKEN) return { ok: false, error: 'Bot token missing' };
  const fileResp = await telegramCall<{ file_path?: string; file_size?: number }>('getFile', { file_id: fileId });
  const filePath = fileResp.ok ? (fileResp.result?.file_path || '').trim() : '';
  if (!filePath || filePath.includes('..') || filePath.startsWith('/')) {
    return { ok: false, error: 'Invalid Telegram file path' };
  }
  if (typeof fileResp.result?.file_size === 'number' && fileResp.result.file_size > 1_500_000) {
    return { ok: false, error: 'Image larger than 1.5 MB' };
  }
  try {
    const resp = await fetch(`https://api.telegram.org/file/bot${TELEGRAM_BOT_TOKEN}/${filePath}`, {
      signal: AbortSignal.timeout(20_000),
    });
    if (!resp.ok) return { ok: false, error: `HTTP ${resp.status}` };
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length < 16 || buf.length > 1_500_000) return { ok: false, error: 'Invalid image size' };
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const isWebp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isJpeg && !isPng && !isWebp) return { ok: false, error: 'Unsupported image format' };
    const ext = isPng ? 'png' : isWebp ? 'webp' : 'jpg';
    const filename = `poster_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    fs.mkdirSync(POSTERS_DIR, { recursive: true });
    const targetPath = path.resolve(POSTERS_DIR, filename);
    if (!targetPath.startsWith(POSTERS_DIR + path.sep)) return { ok: false, error: 'Invalid target path' };
    fs.writeFileSync(targetPath, buf);
    return { ok: true, url: `/api/posters/${filename}` };
  } catch (err) {
    logBot('error', 'telegram_photo_download_failed', { error: (err as Error).message });
    return { ok: false, error: 'Download failed' };
  }
}

function generateShortDocId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function generateMovieCodeServer(): string {
  return `PX-${Math.floor(1000 + Math.random() * 8999)}`;
}

async function recordMovieWatchStats(telegramUserId: number, movieId: string): Promise<void> {
  await botStore.recordViewingHistory(telegramUserId, movieId).catch(() => {});
  if (adminFirestore) {
    await adminFirestore
      .collection('movies')
      .doc(movieId)
      .update({
        viewsCount: FieldValue.increment(1),
        telegramOpensCount: FieldValue.increment(1),
      })
      .catch(() => {});
    const evId = generateShortDocId('ev');
    await adminFirestore
      .collection('movie_statistics')
      .doc(evId)
      .set({
        id: evId,
        eventType: 'telegram_open',
        movieId,
        createdAt: new Date().toISOString(),
      })
      .catch(() => {});
  }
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
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

const botAdminDeps: BotAdminDeps = {
  store: botStore,
  get botUsername() {
    return activeBotUsername;
  },
  isMainAdmin: isMainAdminTelegramUser,
  isAnyAdmin: isAdminTelegramUser,
  telegramCall,
  downloadTelegramPhoto: downloadTelegramPhotoToDisk,
  parseTelegramPostUrl: parseTelegramPostUrlStrict,
  isSafeHttpsUrl,
  isSafeTelegramUrl,
  loadAllMovies: async () => (await loadBotCatalogMovies()).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
  loadCategories: loadPublicCategories,
  loadAllChannels: loadAllMandatoryChannels,
  loadMovieChannels: loadMovieChannelsAdmin,
  getSettings: async (): Promise<BotSettingsRecord> => {
    if (!adminFirestore) return { siteName: 'FILMPLAYX', botUsername: activeBotUsername };
    try {
      const snap = await adminFirestore.collection('admin_settings').doc('global').get();
      const d = snap.exists ? (snap.data() as Record<string, unknown>) : {};
      return {
        siteName: typeof d.siteName === 'string' && d.siteName ? d.siteName : 'FILMPLAYX',
        primaryMovieChannelUrl: typeof d.primaryMovieChannelUrl === 'string' ? d.primaryMovieChannelUrl : undefined,
        botUsername: activeBotUsername || (typeof d.botUsername === 'string' ? d.botUsername : ''),
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : undefined,
      };
    } catch {
      return { siteName: 'FILMPLAYX', botUsername: activeBotUsername };
    }
  },
  updateSettings: async (patch) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const ref = adminFirestore.collection('admin_settings').doc('global');
      const snap = await ref.get();
      const prev = snap.exists ? (snap.data() as Record<string, unknown>) : {};
      const next = {
        siteName: patch.siteName ?? (typeof prev.siteName === 'string' ? prev.siteName : 'FILMPLAYX'),
        defaultLanguage: 'uz',
        hideAdsForPremium: typeof prev.hideAdsForPremium === 'boolean' ? prev.hideAdsForPremium : true,
        referralRewardDays: typeof prev.referralRewardDays === 'number' ? prev.referralRewardDays : 3,
        freeFavoritesLimit: typeof prev.freeFavoritesLimit === 'number' ? prev.freeFavoritesLimit : 50,
        premiumFavoritesLimit: typeof prev.premiumFavoritesLimit === 'number' ? prev.premiumFavoritesLimit : 500,
        botUsername: activeBotUsername || '',
        primaryMovieChannelUrl:
          patch.primaryMovieChannelUrl ??
          (typeof prev.primaryMovieChannelUrl === 'string' ? prev.primaryMovieChannelUrl : ''),
        updatedAt: new Date().toISOString(),
      };
      await ref.set(next, { merge: true });
      firestoreDiag.connected = true;
      return { ok: true, settings: next };
    } catch (err) {
      logBot('error', 'bot_admin_update_settings_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Sozlamalarni saqlab bo‘lmadi.') };
    }
  },
  saveMovie: async (input) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const existing = await loadBotCatalogMovies();
      const normTitle = input.titleUz.trim().toLowerCase();
      const normUrl = (input.telegramPostUrl || '').trim().toLowerCase();
      const dup = existing.find((m) => {
        if (input.id && m.id === input.id) return false;
        if (input.deliveryMode === 'channel_post' && normUrl && m.telegramPostUrl.trim().toLowerCase() === normUrl) {
          return true;
        }
        return m.titleLowerUz === normTitle && m.releaseYear === input.releaseYear;
      });
      if (dup) {
        return { ok: false, error: `Bu film bazada mavjud: «${dup.titleUz}» (${dup.releaseYear}) — ${dup.code}.` };
      }

      const id = input.id?.trim() || generateShortDocId('mv');
      const now = new Date().toISOString();
      const movieDoc = {
        id,
        code: generateMovieCodeServer(),
        titleUz: input.titleUz,
        titleRu: input.titleUz,
        titleLowerUz: input.titleUz.toLowerCase(),
        titleLowerRu: input.titleUz.toLowerCase(),
        descriptionUz: input.descriptionUz,
        descriptionRu: input.descriptionUz,
        releaseYear: input.releaseYear,
        categoryIds: input.categoryIds || [],
        durationMinutes: 100,
        language: input.language || "O'zbekcha",
        quality: input.quality || 'Full HD 1080p',
        ...(typeof input.editorialRating === 'number' && input.editorialRating >= 1 && input.editorialRating <= 10
          ? { editorialRating: input.editorialRating }
          : {}),
        ...(input.movieChannelDocId ? { movieChannelDocId: input.movieChannelDocId } : {}),
        posterUrl: input.posterUrl || '',
        telegramChannelId: input.telegramChannelId || 'bot_upload',
        telegramMessageId: Math.max(1, Number(input.telegramMessageId || 1)),
        telegramPostUrl: input.telegramPostUrl || `https://t.me/${activeBotUsername || 'PlayxFilm_bot'}`,
        ...(input.telegramVideoFileId ? { telegramVideoFileId: input.telegramVideoFileId } : {}),
        deliveryMode: input.deliveryMode,
        isFeatured: false,
        isPremiumOnly: false,
        viewsCount: 0,
        telegramOpensCount: 0,
        searchHitsCount: 0,
        ratingSum: 0,
        ratingCount: 0,
        averageRating: 0,
        createdAt: now,
        updatedAt: now,
      };
      await adminFirestore.collection('movies').doc(id).set(movieDoc);
      firestoreDiag.connected = true;
      return { ok: true, movie: movieDoc };
    } catch (err) {
      logBot('error', 'bot_admin_save_movie_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Filmni bazaga saqlab bo‘lmadi.') };
    }
  },
  updateMovieField: async (movieId, patch) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const updateObj: Record<string, unknown> = { ...patch, updatedAt: new Date().toISOString() };
      if (typeof patch.titleUz === 'string') updateObj.titleLowerUz = patch.titleUz.toLowerCase();
      if (typeof patch.titleRu === 'string') updateObj.titleLowerRu = patch.titleRu.toLowerCase();
      await adminFirestore.collection('movies').doc(movieId).update(updateObj);
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_update_movie_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Filmni yangilab bo‘lmadi.') };
    }
  },
  deleteMovie: async (movieId) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      await adminFirestore.collection('movies').doc(movieId).delete();
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_delete_movie_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Filmni o‘chirib bo‘lmadi.') };
    }
  },
  saveCategory: async (input) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const id = input.id?.trim() || slugifyUz(input.nameUz);
      const ref = adminFirestore.collection('categories').doc(id);
      const prev = (await ref.get()).data() as Record<string, unknown> | undefined;
      const now = new Date().toISOString();
      const catDoc = {
        id,
        slug: typeof prev?.slug === 'string' ? prev.slug : id,
        nameUz: input.nameUz.trim(),
        nameRu: (input.nameRu || input.nameUz).trim(),
        isPremiumOnly: typeof prev?.isPremiumOnly === 'boolean' ? prev.isPremiumOnly : false,
        sortOrder: typeof input.sortOrder === 'number' ? input.sortOrder : typeof prev?.sortOrder === 'number' ? prev.sortOrder : 20,
        createdAt: typeof prev?.createdAt === 'string' ? prev.createdAt : now,
        updatedAt: now,
      };
      await ref.set(catDoc);
      firestoreDiag.connected = true;
      return { ok: true, category: catDoc };
    } catch (err) {
      logBot('error', 'bot_admin_save_category_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kategoriyani saqlab bo‘lmadi.') };
    }
  },
  deleteCategory: async (categoryId) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      await adminFirestore.collection('categories').doc(categoryId).delete();
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_delete_category_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kategoriyani o‘chirib bo‘lmadi.') };
    }
  },
  seedDefaultCategories: async () => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const existing = await loadPublicCategories();
      const existingIds = new Set(existing.map((c) => c.id));
      const existingNames = new Set(existing.map((c) => c.nameUz.trim().toLowerCase()));
      const now = new Date().toISOString();
      let added = 0;
      for (const cat of DEFAULT_UZBEK_CATEGORIES) {
        if (existingIds.has(cat.id) || existingNames.has(cat.nameUz.trim().toLowerCase())) continue;
        await adminFirestore.collection('categories').doc(cat.id).set({
          id: cat.id,
          slug: cat.slug,
          nameUz: cat.nameUz,
          nameRu: cat.nameRu,
          isPremiumOnly: false,
          sortOrder: cat.sortOrder,
          createdAt: now,
          updatedAt: now,
        });
        added += 1;
      }
      firestoreDiag.connected = true;
      return { ok: true, added, total: existing.length + added };
    } catch (err) {
      logBot('error', 'bot_admin_seed_categories_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kategoriyalarni qo‘shib bo‘lmadi.') };
    }
  },
  saveChannel: async (input) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const cleanTitle = input.title.trim().slice(0, 120);
      const cleanChannelId = input.channelId.trim().slice(0, 128);
      const cleanInviteUrl = input.inviteUrl.trim().slice(0, 300);
      if (!cleanTitle) return { ok: false, error: 'Kanal nomi bo‘sh bo‘lmasligi kerak.' };
      if (!cleanChannelId || cleanChannelId.length < 2) return { ok: false, error: 'Kanal ID noto‘g‘ri.' };
      if (!isSafeTelegramUrl(cleanInviteUrl)) {
        return { ok: false, error: 'Taklif havolasi https://t.me/... formatida bo‘lishi kerak.' };
      }

      const isEdit = Boolean(input.id?.trim());
      const id = input.id?.trim() || generateShortDocId('ch');
      const allSnap = await adminFirestore.collection('mandatory_channels').get();
      const normKey = normalizeChannelKey(cleanChannelId);
      const dupDoc = allSnap.docs.find((d) => {
        if (d.id === id) return false;
        const data = d.data() as Record<string, unknown>;
        return normalizeChannelKey(asStr(data.channelId)) === normKey;
      });
      if (dupDoc) {
        const dupTitle = asStr((dupDoc.data() as Record<string, unknown>).title) || cleanChannelId;
        return { ok: false, error: `Bu majburiy kanal allaqachon mavjud: «${dupTitle}».` };
      }

      const ref = adminFirestore.collection('mandatory_channels').doc(id);
      const prev = isEdit ? ((await ref.get()).data() as Record<string, unknown> | undefined) : undefined;
      const now = new Date().toISOString();
      const username = cleanChannelId.startsWith('@') ? cleanChannelId.slice(1) : undefined;
      const channelDoc = {
        id,
        title: cleanTitle,
        channelId: cleanChannelId,
        ...(username ? { username: username.slice(0, 100) } : {}),
        inviteUrl: cleanInviteUrl,
        channelType: input.channelType,
        isEnabled: typeof input.isEnabled === 'boolean' ? input.isEnabled : true,
        sortOrder: typeof prev?.sortOrder === 'number' ? prev.sortOrder : allSnap.size + 1,
        createdAt: typeof prev?.createdAt === 'string' ? prev.createdAt : now,
        updatedAt: now,
      };
      await ref.set(channelDoc);
      firestoreDiag.connected = true;
      return { ok: true, channel: channelDoc };
    } catch (err) {
      logBot('error', 'bot_admin_save_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kanalni saqlab bo‘lmadi.') };
    }
  },
  toggleChannel: async (channelId, isEnabled) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      await adminFirestore.collection('mandatory_channels').doc(channelId).update({
        isEnabled,
        updatedAt: new Date().toISOString(),
      });
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_toggle_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kanal holatini yangilab bo‘lmadi.') };
    }
  },
  deleteChannel: async (channelId) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      await adminFirestore.collection('mandatory_channels').doc(channelId).delete();
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_delete_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kanalni o‘chirib bo‘lmadi.') };
    }
  },
  saveMovieChannel: async (input) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const cleanTitle = input.title.trim().slice(0, 120);
      const cleanChannelId = input.channelId.trim().slice(0, 128);
      if (!cleanTitle) return { ok: false, error: 'Kanal nomi bo‘sh bo‘lmasligi kerak.' };
      if (!cleanChannelId || cleanChannelId.length < 2) return { ok: false, error: 'Kanal ID noto‘g‘ri.' };

      const id = input.id?.trim() || generateShortDocId('mch');
      const allSnap = await adminFirestore.collection('movie_channels').get();
      const normKey = normalizeChannelKey(cleanChannelId);
      const normUser = (input.username || '').trim().replace(/^@/, '').toLowerCase();
      const dupDoc = allSnap.docs.find((d) => {
        if (d.id === id) return false;
        const data = d.data() as Record<string, unknown>;
        const dKey = normalizeChannelKey(asStr(data.channelId));
        const dUser = asStr(data.username).replace(/^@/, '').toLowerCase();
        return dKey === normKey || (normUser && dUser && dUser === normUser);
      });
      if (dupDoc) {
        const dupTitle = asStr((dupDoc.data() as Record<string, unknown>).title) || cleanChannelId;
        return { ok: false, error: `Bu kino kanali allaqachon ulangan: «${dupTitle}».` };
      }

      const ref = adminFirestore.collection('movie_channels').doc(id);
      const prev = allSnap.docs.find((d) => d.id === id)?.data() as Record<string, unknown> | undefined;
      const now = new Date().toISOString();
      const username = input.username || (cleanChannelId.startsWith('@') ? cleanChannelId.slice(1) : undefined);

      if (input.isDefault) {
        for (const d of allSnap.docs) {
          if (d.id !== id && d.data().isDefault) {
            await d.ref.update({ isDefault: false, updatedAt: now }).catch(() => {});
          }
        }
      }

      const doc: MovieChannelRecord = {
        id,
        title: cleanTitle,
        channelId: cleanChannelId,
        ...(username ? { username: username.slice(0, 100) } : {}),
        ...(input.inviteUrl ? { inviteUrl: input.inviteUrl.trim().slice(0, 300) } : {}),
        channelType: input.channelType === 'private' ? 'private' : 'public',
        ...(input.categoryId ? { categoryId: input.categoryId.slice(0, 128) } : {}),
        isActive: typeof input.isActive === 'boolean' ? input.isActive : true,
        isDefault: typeof input.isDefault === 'boolean' ? input.isDefault : Boolean(prev?.isDefault),
        isMandatory: typeof input.isMandatory === 'boolean' ? input.isMandatory : Boolean(prev?.isMandatory),
        ...(typeof input.memberCount === 'number' ? { memberCount: input.memberCount } : {}),
        ...(typeof input.botIsAdmin === 'boolean' ? { botIsAdmin: input.botIsAdmin } : {}),
        ...(input.detectedStatus ? { detectedStatus: input.detectedStatus.slice(0, 40) } : {}),
        ...(input.verificationNote ? { verificationNote: input.verificationNote.slice(0, 300) } : {}),
        ...(input.lastCheckedAt ? { lastCheckedAt: input.lastCheckedAt.slice(0, 40) } : {}),
        createdAt: typeof prev?.createdAt === 'string' ? prev.createdAt : now,
        updatedAt: now,
      };
      await ref.set(doc);
      firestoreDiag.connected = true;
      return { ok: true, channel: doc };
    } catch (err) {
      logBot('error', 'bot_admin_save_movie_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kino kanalini saqlab bo‘lmadi.') };
    }
  },
  setDefaultMovieChannel: async (id) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      const snap = await adminFirestore.collection('movie_channels').get();
      const now = new Date().toISOString();
      let found = false;
      for (const d of snap.docs) {
        if (d.id === id) {
          found = true;
          await d.ref.update({ isDefault: true, updatedAt: now });
        } else if (d.data().isDefault) {
          await d.ref.update({ isDefault: false, updatedAt: now });
        }
      }
      firestoreDiag.connected = true;
      return found ? { ok: true } : { ok: false, error: 'Kanal topilmadi.' };
    } catch (err) {
      logBot('error', 'bot_admin_set_default_movie_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Asosiy kanalni belgilab bo‘lmadi.') };
    }
  },
  toggleMovieChannel: async (id, isActive) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      await adminFirestore.collection('movie_channels').doc(id).update({ isActive, updatedAt: new Date().toISOString() });
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_toggle_movie_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kanal holatini yangilab bo‘lmadi.') };
    }
  },
  deleteMovieChannel: async (id) => {
    if (!adminFirestore) return { ok: false, error: getFirestoreUnavailableMessage() };
    try {
      await adminFirestore.collection('movie_channels').doc(id).delete();
      firestoreDiag.connected = true;
      return { ok: true };
    } catch (err) {
      logBot('error', 'bot_admin_delete_movie_channel_error', { code: extractFirestoreErrorCode(err), error: (err as Error).message });
      return { ok: false, error: formatFirestoreWriteError(err, 'Kino kanalini o‘chirib bo‘lmadi.') };
    }
  },
  recordBroadcast: async (input) => {
    if (!adminFirestore) return;
    try {
      const id = generateShortDocId('bc');
      await adminFirestore.collection('broadcast_history').doc(id).set({
        id,
        title: (input.text.slice(0, 80) || (input.hasPhoto ? 'Rasm eʼlon' : 'Eʼlon')).trim(),
        messageText: (input.text.slice(0, 3500) || '[Rasm]'),
        targetAudience: 'all',
        sentCount: input.sentCount,
        failedCount: input.failedCount,
        createdBy: input.createdBy,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      logBot('warn', 'bot_admin_record_broadcast_error', { error: (err as Error).message });
    }
  },
  getStatsExtras: async () => ({
    botMode: activeMode,
    storageMode: botStore.getStorageMode(),
    pendingJoinRequests: await botStore.getPendingJoinRequestCount(),
  }),
  log: logBot,
};

const botDeps: BotDependencies = {
  store: botStore,
  get botUsername() {
    return activeBotUsername;
  },
  isAdminUser: isAdminTelegramUser,
  adminDeps: botAdminDeps,
  telegramCall,
  sendWelcomePhoto,
  sendMoviePosterPhoto,
  recordMovieWatch: recordMovieWatchStats,
  loadMovies: loadBotCatalogMovies,
  loadCategories: loadPublicCategories,
  loadMandatoryChannels,
  log: logBot,
};

// Register Telegram Bot commands only (NO Mini App menu button!)
async function configureBotCommands(): Promise<void> {
  const commands = [
    { command: 'start', description: 'FILMPLAYX — Filmlar olamiga kirish' },
    { command: 'admin', description: 'Admin panel (faqat administrator)' },
  ];
  await telegramCall('setMyCommands', { commands });
  await telegramCall('setMyCommands', { commands, scope: { type: 'all_private_chats' } });
  // Reset menu button back to default commands (never web_app!)
  await telegramCall('setChatMenuButton', { menu_button: { type: 'commands' } });
  logBot('info', 'bot_commands_registered', { commands: commands.map((c) => c.command) });
}

async function runPollingLoop(): Promise<void> {
  if (pollingRunning) return;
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

        if (pollingStopFlag || controller.signal.aborted) break;

        if (!resp.ok || !Array.isArray(resp.result)) {
          if (resp.error_code === 409) {
            if (/webhook is active/i.test(resp.description || '')) {
              activeMode = 'webhook';
              break;
            }
            pollingConflictCount += 1;
            const waitMs = Math.min(60_000, 5_000 * Math.pow(2, Math.min(4, pollingConflictCount - 1))) + Math.floor(Math.random() * 1000);
            if (pollingConflictCount === 3) {
              logBot('warn', 'polling_conflict_other_instance', { conflictCount: pollingConflictCount, retryInMs: waitMs });
            }
            await sleepAbortable(waitMs, controller.signal);
            continue;
          }
          await sleepAbortable(backoffMs, controller.signal);
          backoffMs = Math.min(15_000, backoffMs * 2);
          continue;
        }

        pollingConflictCount = 0;
        backoffMs = 1500;
        for (const upd of resp.result) {
          if (typeof upd.update_id === 'number') offset = Math.max(offset, upd.update_id + 1);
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
    if (activePollingAbort === controller) activePollingAbort = null;
    logBot('info', 'polling_stopped');
  }
}

async function initTelegramBotOnStartup(): Promise<void> {
  if (!TELEGRAM_BOT_TOKEN) {
    activeMode = 'unconfigured';
    logBot('warn', 'telegram_token_missing');
    return;
  }

  const me = await telegramCall<{ id: number; username: string }>('getMe');
  if (!me.ok || !me.result) {
    logBot('error', 'telegram_getme_failed', { error: me.description });
    return;
  }
  activeBotUsername = me.result.username || activeBotUsername;
  logBot('info', 'telegram_bot_connected', { botId: me.result.id, username: activeBotUsername, storage: botStore.getStorageMode() });

  await configureBotCommands();

  const targetWebhookUrl = APP_URL && isSafeHttpsUrl(APP_URL) ? `${APP_URL}/api/telegram/webhook` : '';
  if (TELEGRAM_MODE === 'polling') {
    stopPollingLoop();
    activeMode = 'polling';
    await telegramCall('deleteWebhook', { drop_pending_updates: false });
    void runPollingLoop();
    return;
  }

  if (targetWebhookUrl) {
    stopPollingLoop();
    activeMode = 'webhook';
    const requiredUpdates = ['message', 'callback_query', 'chat_join_request', 'chat_member'];
    const info = await telegramCall<{ url?: string; allowed_updates?: string[] }>('getWebhookInfo');
    const hasAll = requiredUpdates.every((u) => new Set(info.result?.allowed_updates || []).has(u));
    if (!info.ok || info.result?.url !== targetWebhookUrl || !hasAll) {
      const payload: Record<string, unknown> = { url: targetWebhookUrl, allowed_updates: requiredUpdates };
      if (TELEGRAM_WEBHOOK_SECRET) payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
      await telegramCall('setWebhook', payload);
    }
  }
}

// Health check (safe, non-secret status only)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    platform: 'FILMPLAYX',
    mode: 'telegram-bot-only',
    botConfigured: Boolean(TELEGRAM_BOT_TOKEN),
    botMode: activeMode,
    botUsername: activeBotUsername || '',
    storageMode: botStore.getStorageMode(),
    firestore: {
      configured: firestoreDiag.configured,
      connected: firestoreDiag.connected,
      mode: firestoreDiag.mode,
      projectId: firestoreDiag.projectId,
      databaseId: firestoreDiag.databaseId,
      ...(firestoreDiag.errorCode ? { errorCode: firestoreDiag.errorCode } : {}),
    },
  });
});

// Serve uploaded movie posters safely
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
  res.setHeader('Content-Type', ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(fullPath);
});

// Telegram webhook receiver
app.post('/api/telegram/webhook', rateLimit(180), (req: Request, res: Response) => {
  if (TELEGRAM_WEBHOOK_SECRET) {
    const provided = typeof req.headers['x-telegram-bot-api-secret-token'] === 'string'
      ? req.headers['x-telegram-bot-api-secret-token']
      : '';
    if (!provided || !safeCompareSecret(TELEGRAM_WEBHOOK_SECRET, provided)) {
      logBot('warn', 'webhook_secret_mismatch');
      res.status(401).json({ error: 'Invalid webhook secret token.' });
      return;
    }
  }
  const update = req.body as TelegramUpdate;
  res.status(200).json({ ok: true });
  if (!TELEGRAM_BOT_TOKEN) return;
  void handleTelegramUpdate(botDeps, update).catch((err) => {
    logBot('error', 'webhook_async_failure', { updateId: update?.update_id, error: (err as Error).message });
  });
});

// Graceful shutdown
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

// Note: helper exported only to avoid unused import warning
void checkUserSubscriptions;

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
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
    logBot('info', 'server_started', { port: PORT, env: isProd ? 'production' : 'development', storage: botStore.getStorageMode() });
    void verifyAdminFirestoreConnection();
    void initTelegramBotOnStartup();
  });
}

startServer().catch((err) => {
  logBot('error', 'server_startup_failed', { error: (err as Error).message });
  process.exit(1);
});
