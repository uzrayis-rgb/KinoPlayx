import crypto from 'crypto';

export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  is_premium?: boolean;
}

export interface ValidatedInitData {
  ok: true;
  user: TelegramWebAppUser;
  authDate: number;
  startParam?: string;
  queryId?: string;
}

export interface InvalidInitData {
  ok: false;
  error: string;
}

export type InitDataValidationResult = ValidatedInitData | InvalidInitData;

const DEFAULT_MAX_AGE_SECONDS = 24 * 60 * 60; // 24 hours
const MAX_FUTURE_SKEW_SECONDS = 5 * 60; // 5 minutes

/**
 * Cryptographically verifies Telegram Mini App `initData` using HMAC-SHA256
 * per https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function validateTelegramInitData(
  rawInitData: string,
  botToken: string,
  options?: { maxAgeSeconds?: number; nowUnixSeconds?: number }
): InitDataValidationResult {
  const trimmed = (rawInitData || '').trim();
  const cleanToken = (botToken || '').trim();

  if (!cleanToken) {
    return { ok: false, error: 'Telegram bot token is not configured on the server.' };
  }
  if (!trimmed || trimmed.length > 8192) {
    return { ok: false, error: 'Missing or invalid Telegram initData.' };
  }

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(trimmed);
  } catch {
    return { ok: false, error: 'Malformed Telegram initData query string.' };
  }

  const receivedHash = params.get('hash') || '';
  if (!/^[0-9a-f]{64}$/i.test(receivedHash)) {
    return { ok: false, error: 'Invalid Telegram initData signature format.' };
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') {
      pairs.push(`${key}=${value}`);
    }
  });
  pairs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(cleanToken, 'utf8').digest();
  const computedHashHex = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString, 'utf8')
    .digest('hex');

  const expectedBuf = Buffer.from(computedHashHex.toLowerCase(), 'hex');
  const receivedBuf = Buffer.from(receivedHash.toLowerCase(), 'hex');
  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return { ok: false, error: 'Telegram initData signature verification failed.' };
  }

  const authDateRaw = params.get('auth_date') || '';
  const authDate = Number(authDateRaw);
  const nowSec = options?.nowUnixSeconds ?? Math.floor(Date.now() / 1000);
  const maxAge = options?.maxAgeSeconds ?? DEFAULT_MAX_AGE_SECONDS;

  if (!Number.isFinite(authDate) || authDate <= 0) {
    return { ok: false, error: 'Missing Telegram auth_date timestamp.' };
  }
  if (authDate > nowSec + MAX_FUTURE_SKEW_SECONDS) {
    return { ok: false, error: 'Telegram initData timestamp is in the future.' };
  }
  if (nowSec - authDate > maxAge) {
    return { ok: false, error: 'Telegram session expired. Please reopen the Mini App.' };
  }

  const userJson = params.get('user');
  if (!userJson) {
    return { ok: false, error: 'Missing Telegram user payload in initData.' };
  }

  let parsedUser: unknown;
  try {
    parsedUser = JSON.parse(userJson);
  } catch {
    return { ok: false, error: 'Malformed Telegram user JSON.' };
  }

  if (!parsedUser || typeof parsedUser !== 'object') {
    return { ok: false, error: 'Invalid Telegram user object.' };
  }

  const u = parsedUser as Record<string, unknown>;
  const userId = Number(u.id);
  if (!Number.isInteger(userId) || userId <= 0) {
    return { ok: false, error: 'Invalid Telegram user ID.' };
  }

  const firstName = typeof u.first_name === 'string' ? u.first_name.trim().slice(0, 100) : '';
  const lastName = typeof u.last_name === 'string' ? u.last_name.trim().slice(0, 100) : undefined;
  const username = typeof u.username === 'string' ? u.username.trim().slice(0, 64) : undefined;
  const languageCode = typeof u.language_code === 'string' ? u.language_code.trim().slice(0, 16) : undefined;
  const photoUrl =
    typeof u.photo_url === 'string' && /^https:\/\//i.test(u.photo_url)
      ? u.photo_url.slice(0, 500)
      : undefined;

  return {
    ok: true,
    user: {
      id: userId,
      first_name: firstName || 'Viewer',
      ...(lastName ? { last_name: lastName } : {}),
      ...(username ? { username } : {}),
      ...(languageCode ? { language_code: languageCode } : {}),
      ...(photoUrl ? { photo_url: photoUrl } : {}),
      ...(typeof u.is_premium === 'boolean' ? { is_premium: u.is_premium } : {}),
    },
    authDate,
    startParam: params.get('start_param') || undefined,
    queryId: params.get('query_id') || undefined,
  };
}

/**
 * Helper used only in automated tests to construct cryptographically signed initData.
 */
export function signTelegramInitDataForTest(
  paramsObj: Record<string, string>,
  botToken: string
): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(paramsObj)) {
    params.set(k, v);
  }
  const pairs: string[] = [];
  params.forEach((value, key) => {
    pairs.push(`${key}=${value}`);
  });
  pairs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken, 'utf8').digest();
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString, 'utf8').digest('hex');
  params.set('hash', hash);
  return params.toString();
}
