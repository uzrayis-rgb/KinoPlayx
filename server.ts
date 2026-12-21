import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response, type NextFunction } from 'express';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const TELEGRAM_WEBHOOK_SECRET = process.env.TELEGRAM_WEBHOOK_SECRET || '';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'uzrayis@gmail.com';
const APP_URL = process.env.APP_URL || '';

// Initialize Firebase Admin ONLY for ID token verification (requires zero IAM)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const app = express();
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
      // Check admins/{uid} via Firestore REST using caller's verified token
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/admins/${encodeURIComponent(decoded.uid)}`;
      const checkResp = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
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

// Helper for calling Telegram Bot API securely from server
async function telegramCall<T = unknown>(method: string, body?: Record<string, unknown>): Promise<{ ok: boolean; result?: T; description?: string }> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN is not configured on the server.' };
  }
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  const data = (await resp.json()) as { ok: boolean; result?: T; description?: string };
  return data;
}

// Helper to parse Firestore REST document fields cleanly
interface FirestoreRestField {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  arrayValue?: { values?: FirestoreRestField[] };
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

interface PublicCatalogMovie {
  id: string;
  code: string;
  titleUz: string;
  titleRu: string;
  descriptionUz: string;
  descriptionRu: string;
  releaseYear: number;
  durationMinutes: number;
  language: string;
  telegramPostUrl: string;
  averageRating: number;
  viewsCount: number;
}

interface PublicMandatoryChannel {
  id: string;
  title: string;
  channelId: string;
  inviteUrl: string;
  isEnabled: boolean;
}

async function fetchPublicCollection(collectionName: string, pageSize = 100): Promise<Record<string, FirestoreRestField>[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/${collectionName}?pageSize=${pageSize}&key=${firebaseConfig.apiKey}`;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return [];
    const data = (await resp.json()) as { documents?: Array<{ fields?: Record<string, FirestoreRestField> }> };
    return (data.documents || []).map((d) => d.fields || {});
  } catch {
    return [];
  }
}

async function loadPublicMovies(): Promise<PublicCatalogMovie[]> {
  const docs = await fetchPublicCollection('movies', 100);
  return docs
    .map((f) => ({
      id: readRestString(f, 'id'),
      code: readRestString(f, 'code'),
      titleUz: readRestString(f, 'titleUz'),
      titleRu: readRestString(f, 'titleRu'),
      descriptionUz: readRestString(f, 'descriptionUz'),
      descriptionRu: readRestString(f, 'descriptionRu'),
      releaseYear: readRestNumber(f, 'releaseYear'),
      durationMinutes: readRestNumber(f, 'durationMinutes'),
      language: readRestString(f, 'language'),
      telegramPostUrl: readRestString(f, 'telegramPostUrl'),
      averageRating: readRestNumber(f, 'averageRating'),
      viewsCount: readRestNumber(f, 'viewsCount'),
    }))
    .filter((m) => m.id && m.telegramPostUrl.startsWith('https://t.me/'));
}

async function loadMandatoryChannels(): Promise<PublicMandatoryChannel[]> {
  const docs = await fetchPublicCollection('mandatory_channels', 50);
  return docs
    .map((f) => ({
      id: readRestString(f, 'id'),
      title: readRestString(f, 'title'),
      channelId: readRestString(f, 'channelId'),
      inviteUrl: readRestString(f, 'inviteUrl'),
      isEnabled: readRestBool(f, 'isEnabled'),
    }))
    .filter((c) => c.id && c.isEnabled && c.channelId);
}

// Per-chat language memory inside bot webhook session
const botChatLanguages = new Map<number, 'uz' | 'ru'>();

async function checkUserSubscriptions(telegramUserId: number): Promise<{
  subscribedAll: boolean;
  missing: PublicMandatoryChannel[];
  checked: number;
}> {
  const channels = await loadMandatoryChannels();
  if (channels.length === 0) {
    return { subscribedAll: true, missing: [], checked: 0 };
  }
  const missing: PublicMandatoryChannel[] = [];
  for (const ch of channels) {
    const resp = await telegramCall<{ status?: string }>('getChatMember', {
      chat_id: ch.channelId,
      user_id: telegramUserId,
    });
    const status = resp.ok ? resp.result?.status : undefined;
    const isMember = status === 'member' || status === 'administrator' || status === 'creator';
    if (!isMember) {
      missing.push(ch);
    }
  }
  return {
    subscribedAll: missing.length === 0,
    missing,
    checked: channels.length,
  };
}

// Safe health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, botConfigured: Boolean(TELEGRAM_BOT_TOKEN) });
});

// Admin: inspect live Telegram bot connection & webhook state
app.get('/api/telegram/status', rateLimit(30), verifyAdminRequest, async (_req: AuthedRequest, res: Response) => {
  if (!TELEGRAM_BOT_TOKEN) {
    res.json({
      configured: false,
      webhookSecretConfigured: Boolean(TELEGRAM_WEBHOOK_SECRET),
      suggestedWebhookUrl: APP_URL ? `${APP_URL.replace(/\/$/, '')}/api/telegram/webhook` : '',
      message: 'Add TELEGRAM_BOT_TOKEN in server environment variables / Secrets panel to connect your bot.',
    });
    return;
  }
  try {
    const [me, webhookInfo] = await Promise.all([
      telegramCall<{ id: number; username: string; first_name: string }>('getMe'),
      telegramCall<{ url: string; pending_update_count: number; last_error_message?: string }>('getWebhookInfo'),
    ]);
    res.json({
      configured: true,
      webhookSecretConfigured: Boolean(TELEGRAM_WEBHOOK_SECRET),
      bot: me.ok ? me.result : null,
      botError: me.ok ? null : me.description,
      webhook: webhookInfo.ok ? webhookInfo.result : null,
      suggestedWebhookUrl: APP_URL ? `${APP_URL.replace(/\/$/, '')}/api/telegram/webhook` : '',
    });
  } catch {
    res.status(502).json({ configured: true, error: 'Failed to reach Telegram Bot API.' });
  }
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
  const payload: Record<string, unknown> = { url: parsed.data.webhookUrl };
  if (TELEGRAM_WEBHOOK_SECRET) {
    payload.secret_token = TELEGRAM_WEBHOOK_SECRET;
  }
  try {
    const result = await telegramCall('setWebhook', payload);
    if (!result.ok) {
      res.status(400).json({ error: result.description || 'Telegram rejected setWebhook request.' });
      return;
    }
    res.json({ ok: true, result });
  } catch {
    res.status(502).json({ error: 'Failed to configure webhook with Telegram.' });
  }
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
  try {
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
  } catch {
    res.status(502).json({ error: 'Failed to check channel via Telegram API.' });
  }
});

// Subscription check endpoint (requires real TELEGRAM_BOT_TOKEN + Telegram user ID)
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
    const result = await checkUserSubscriptions(parsed.data.telegramUserId);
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
    try {
      const r = await telegramCall('sendMessage', {
        chat_id: chatId,
        text: parsed.data.messageText,
      });
      if (r.ok) sentCount += 1;
      else failedCount += 1;
    } catch {
      failedCount += 1;
    }
  }
  res.json({ ok: true, sentCount, failedCount });
});

// Real Telegram bot webhook endpoint
interface TelegramUpdate {
  message?: {
    chat: { id: number };
    from?: { id: number; first_name?: string; language_code?: string };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number };
    message?: { chat: { id: number } };
    data?: string;
  };
}

function formatSubscriptionPrompt(missing: PublicMandatoryChannel[], lang: 'uz' | 'ru') {
  const text =
    lang === 'uz'
      ? "Botdan foydalanish uchun quyidagi rasmiy kanallarga a'zo bo'ling:"
      : 'Чтобы пользоваться ботом, подпишитесь на обязательные каналы:';
  const rows: Array<Array<{ text: string; url?: string; callback_data?: string }>> = missing.map(
    (ch) => [{ text: ch.title, url: ch.inviteUrl }]
  );
  rows.push([
    {
      text: lang === 'uz' ? "Obunani tekshirish" : 'Проверить подписку',
      callback_data: 'check_sub',
    },
  ]);
  return { text, reply_markup: { inline_keyboard: rows } };
}

function formatMovieCard(m: PublicCatalogMovie, lang: 'uz' | 'ru') {
  const title = lang === 'uz' ? m.titleUz : m.titleRu;
  const desc = (lang === 'uz' ? m.descriptionUz : m.descriptionRu).slice(0, 320);
  const text =
    lang === 'uz'
      ? `${title} (${m.releaseYear})\nKod: ${m.code}\nReyting: ${m.averageRating.toFixed(1)} / 5\nTil: ${m.language}\n\n${desc}`
      : `${title} (${m.releaseYear})\nКод: ${m.code}\nРейтинг: ${m.averageRating.toFixed(1)} / 5\nЯзык: ${m.language}\n\n${desc}`;
  return {
    text,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: lang === 'uz' ? 'FILMNI TOMOSHA QILISH' : 'СМОТРЕТЬ ФИЛЬМ',
            url: m.telegramPostUrl,
          },
        ],
      ],
    },
  };
}

app.post('/api/telegram/webhook', rateLimit(120), async (req: Request, res: Response) => {
  if (TELEGRAM_WEBHOOK_SECRET) {
    const incomingSecret = req.headers['x-telegram-bot-api-secret-token'];
    if (incomingSecret !== TELEGRAM_WEBHOOK_SECRET) {
      res.status(401).json({ error: 'Invalid webhook secret token.' });
      return;
    }
  }
  res.status(200).json({ ok: true });

  const update = req.body as TelegramUpdate;
  if (!TELEGRAM_BOT_TOKEN) return;

  try {
    if (update.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message?.chat.id;
      const userId = cb.from.id;
      if (!chatId) return;
      const lang = botChatLanguages.get(chatId) || 'uz';

      if (cb.data === 'lang_uz' || cb.data === 'lang_ru') {
        const nextLang: 'uz' | 'ru' = cb.data === 'lang_uz' ? 'uz' : 'ru';
        botChatLanguages.set(chatId, nextLang);
        await telegramCall('answerCallbackQuery', { callback_query_id: cb.id });
        await telegramCall('sendMessage', {
          chat_id: chatId,
          text:
            nextLang === 'uz'
              ? "Til O'zbekcha sifatida saqlandi. Film nomi yoki kodini yuboring."
              : 'Язык сохранён: Русский. Отправьте название фильма или код.',
        });
        return;
      }

      if (cb.data === 'check_sub') {
        const sub = await checkUserSubscriptions(userId);
        await telegramCall('answerCallbackQuery', { callback_query_id: cb.id });
        if (sub.subscribedAll) {
          await telegramCall('sendMessage', {
            chat_id: chatId,
            text:
              lang === 'uz'
                ? "Obuna tasdiqlandi. Endi film nomi yoki kodini yuborishingiz mumkin."
                : 'Подписка подтверждена. Отправьте название фильма или код.',
          });
        } else {
          const prompt = formatSubscriptionPrompt(sub.missing, lang);
          await telegramCall('sendMessage', { chat_id: chatId, ...prompt });
        }
        return;
      }
      return;
    }

    const msg = update.message;
    if (!msg?.text || !msg.from) return;
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const text = msg.text.trim();
    const lang =
      botChatLanguages.get(chatId) ||
      (msg.from.language_code?.startsWith('ru') ? 'ru' : 'uz');
    botChatLanguages.set(chatId, lang);

    if (text === '/lang') {
      await telegramCall('sendMessage', {
        chat_id: chatId,
        text: "Tilni tanlang / Выберите язык:",
        reply_markup: {
          inline_keyboard: [
            [
              { text: "O'zbekcha", callback_data: 'lang_uz' },
              { text: 'Русский', callback_data: 'lang_ru' },
            ],
          ],
        },
      });
      return;
    }

    // Check mandatory subscription before unlocking movie catalog features
    const sub = await checkUserSubscriptions(userId);
    if (!sub.subscribedAll) {
      const prompt = formatSubscriptionPrompt(sub.missing, lang);
      await telegramCall('sendMessage', { chat_id: chatId, ...prompt });
      return;
    }

    if (text.startsWith('/start')) {
      const welcome =
        lang === 'uz'
          ? "PLAYX KINO botiga xush kelibsiz!\n\nFilm kodini (masalan: PX-1001) yoki film nomini yuboring.\nBuyruqlar: /top, /categories, /lang, /profile"
          : 'Добро пожаловать в PLAYX KINO!\n\nОтправьте код фильма (например: PX-1001) или его название.\nКоманды: /top, /categories, /lang, /profile';
      const buttons = APP_URL
        ? [[{ text: lang === 'uz' ? 'Saytni ochish' : 'Открыть сайт', url: APP_URL }]]
        : undefined;
      await telegramCall('sendMessage', {
        chat_id: chatId,
        text: welcome,
        ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
      });
      return;
    }

    if (text === '/profile') {
      const profText =
        lang === 'uz'
          ? `Sizning Telegram ID: ${userId}\nTil: O'zbekcha\nKatalog va Premium uchun saytga kiring.`
          : `Ваш Telegram ID: ${userId}\nЯзык: Русский\nПерейдите на сайт для профиля и Premium.`;
      await telegramCall('sendMessage', { chat_id: chatId, text: profText });
      return;
    }

    if (text === '/categories') {
      const cats = await fetchPublicCollection('categories', 50);
      const list = cats
        .map((f) => `• ${readRestString(f, lang === 'uz' ? 'nameUz' : 'nameRu')}`)
        .filter((s) => s.length > 2)
        .join('\n');
      await telegramCall('sendMessage', {
        chat_id: chatId,
        text: list || (lang === 'uz' ? 'Kategoriyalar hali kiritilmagan.' : 'Категории пока не добавлены.'),
      });
      return;
    }

    const movies = await loadPublicMovies();

    if (text === '/top') {
      const top = [...movies]
        .sort((a, b) => b.averageRating - a.averageRating || b.viewsCount - a.viewsCount)
        .slice(0, 10);
      if (top.length === 0) {
        await telegramCall('sendMessage', {
          chat_id: chatId,
          text: lang === 'uz' ? 'Hozircha filmlar mavjud emas.' : 'Фильмы пока не добавлены.',
        });
        return;
      }
      const list = top
        .map((m, i) => `${i + 1}. ${lang === 'uz' ? m.titleUz : m.titleRu} — ${m.code} (${m.averageRating.toFixed(1)}/5)`)
        .join('\n');
      await telegramCall('sendMessage', { chat_id: chatId, text: list });
      return;
    }

    // Exact code match first
    const normalizedUpper = text.toUpperCase();
    const byCode = movies.find((m) => m.code.toUpperCase() === normalizedUpper);
    if (byCode) {
      await telegramCall('sendMessage', { chat_id: chatId, ...formatMovieCard(byCode, lang) });
      return;
    }

    // Title partial case-insensitive match across both Uzbek and Russian
    const q = text.toLowerCase();
    const matches = movies
      .filter((m) => m.titleUz.toLowerCase().includes(q) || m.titleRu.toLowerCase().includes(q))
      .slice(0, 5);

    if (matches.length === 0) {
      await telegramCall('sendMessage', {
        chat_id: chatId,
        text:
          lang === 'uz'
            ? `"${text}" bo'yicha film topilmadi. Boshqa nom yoki kod yuboring.`
            : `По запросу «${text}» фильмы не найдены. Попробуйте другое название или код.`,
      });
      return;
    }

    for (const m of matches) {
      await telegramCall('sendMessage', { chat_id: chatId, ...formatMovieCard(m, lang) });
    }
  } catch (err) {
    console.error('Telegram webhook handler error:', err);
  }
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
    console.log(`PLAYX KINO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
