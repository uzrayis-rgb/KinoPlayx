import dotenv from 'dotenv';

dotenv.config();

function parseAdminIds(raw = '') {
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
    .map((s) => BigInt(s));
}

export const config = {
  botToken: (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || '').trim(),
  botUsername: (process.env.BOT_USERNAME || process.env.TELEGRAM_BOT_USERNAME || '').trim().replace(/^@/, ''),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  adminIds: parseAdminIds(process.env.ADMIN_IDS || process.env.ADMIN_TELEGRAM_IDS || '5729685293'),
  nodeEnv: (process.env.NODE_ENV || 'development').trim(),
  isProd: (process.env.NODE_ENV || '').trim() === 'production',
  port: Number(process.env.PORT || 3000),
  webhookUrl: (process.env.WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL || process.env.APP_URL || '')
    .trim()
    .replace(/\/$/, ''),
  webhookSecret: (process.env.WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET || '').trim(),
  botMode: (process.env.BOT_MODE || 'auto').trim().toLowerCase(), // auto | polling | webhook
  defaultReferralRewardDays: Math.max(0, Number(process.env.REFERRAL_REWARD_DAYS || 3)),
  referralRequiredCount: Math.max(1, Number(process.env.REFERRAL_REQUIRED_COUNT || 1)),
  broadcastDelayMs: Math.max(35, Number(process.env.BROADCAST_DELAY_MS || 55)),
  logLevel: (process.env.LOG_LEVEL || 'info').trim().toLowerCase(),
};

export function redactSecret(text) {
  let out = String(text || '');
  if (config.botToken) out = out.split(config.botToken).join('[REDACTED_BOT_TOKEN]');
  if (config.databaseUrl) out = out.split(config.databaseUrl).join('[REDACTED_DATABASE_URL]');
  if (config.webhookSecret) out = out.split(config.webhookSecret).join('[REDACTED_WEBHOOK_SECRET]');
  return out;
}

export function logger(level, event, meta = {}) {
  const levels = { debug: 10, info: 20, warn: 30, error: 40 };
  const current = levels[config.logLevel] ?? 20;
  const target = levels[level] ?? 20;
  if (target < current) return;
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    service: 'PLAYX-KINO-BOT',
    level,
    event,
    ...meta,
  });
  const safe = redactSecret(entry);
  if (level === 'error') console.error(safe);
  else if (level === 'warn') console.warn(safe);
  else console.log(safe);
}

export function validateStartupConfig({ requireToken = true, requireDb = true } = {}) {
  const missing = [];
  if (requireToken && !config.botToken) missing.push('BOT_TOKEN');
  if (requireDb && !config.databaseUrl) missing.push('DATABASE_URL');
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

export const DEFAULT_CATEGORIES = [
  { slug: 'jangari', nameUz: 'Jangari', nameRu: 'Боевик', sortOrder: 1 },
  { slug: 'komediya', nameUz: 'Komediya', nameRu: 'Комедия', sortOrder: 2 },
  { slug: 'drama', nameUz: 'Drama', nameRu: 'Драма', sortOrder: 3 },
  { slug: 'fantastika', nameUz: 'Fantastika', nameRu: 'Фантастика', sortOrder: 4 },
  { slug: 'sarguzasht', nameUz: 'Sarguzasht', nameRu: 'Приключения', sortOrder: 5 },
  { slug: 'triller', nameUz: 'Triller', nameRu: 'Триллер', sortOrder: 6 },
  { slug: 'qorqinchli', nameUz: "Qo'rqinchli", nameRu: 'Ужасы', sortOrder: 7 },
  { slug: 'romantika', nameUz: 'Romantika', nameRu: 'Романтика', sortOrder: 8 },
  { slug: 'multfilm', nameUz: 'Multfilm', nameRu: 'Мультфильм', sortOrder: 9 },
  { slug: 'hujjatli', nameUz: 'Hujjatli', nameRu: 'Документальный', sortOrder: 10 },
];

export const DEFAULT_SETTINGS = {
  welcome_uz:
    "🎬 <b>PLAYX KINO</b> ga xush kelibsiz!\n\nKino kodini yuboring yoki quyidagi tugmalardan foydalaning.\n🍿 Yoqimli tomosha!",
  welcome_ru:
    '🎬 Добро пожаловать в <b>PLAYX KINO</b>!\n\nОтправьте код фильма или воспользуйтесь кнопками ниже.\n🍿 Приятного просмотра!',
  premium_price_text: "30 kun — 25 000 so'm",
  referral_reward_days: String(config.defaultReferralRewardDays),
  restrict_premium_content: 'true',
  maintenance_mode: 'false',
  support_contact: '',
};
