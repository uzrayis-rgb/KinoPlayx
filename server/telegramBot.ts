import type { BotStore, BotUserRecord } from './botStore.ts';
import {
  ADMIN_DENIED_TEXT,
  DEFAULT_UZBEK_CATEGORIES,
  handleAdminCallback,
  handleAdminWizardMessage,
  sendAdminHome,
  type BotAdminDeps,
} from './botAdmin.ts';

export interface PublicCatalogMovie {
  id: string;
  code: string;
  titleUz: string;
  titleRu: string;
  descriptionUz: string;
  descriptionRu: string;
  releaseYear: number;
  durationMinutes: number;
  language: string;
  quality?: string;
  editorialRating?: number;
  movieChannelDocId?: string;
  categoryIds: string[];
  posterUrl?: string;
  telegramPostUrl: string;
  telegramVideoFileId?: string;
  deliveryMode?: 'channel_post' | 'bot_video';
  averageRating: number;
  ratingCount?: number;
  viewsCount: number;
  telegramOpensCount?: number;
  createdAt?: string;
}

export interface PublicCategory {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  sortOrder: number;
}

export type MandatoryChannelType = 'public' | 'private' | 'join_request';

export interface PublicMandatoryChannel {
  id: string;
  title: string;
  channelId: string;
  username?: string;
  inviteUrl: string;
  channelType?: MandatoryChannelType;
  isEnabled: boolean;
}

export interface MissingMandatoryChannelResult extends PublicMandatoryChannel {
  status: 'not_subscribed' | 'pending_approval' | 'config_error';
}

export interface InlineButton {
  text: string;
  url?: string;
  callback_data?: string;
}

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    chat: { id: number; type?: string };
    from?: {
      id: number;
      is_bot?: boolean;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id: string; file_size?: number; width?: number; height?: number }>;
    video?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number; duration?: number };
    document?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number };
  };
  callback_query?: {
    id: string;
    from: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    message?: { chat: { id: number; type?: string }; message_id?: number };
    data?: string;
  };
  chat_join_request?: {
    chat: { id: number; title?: string; username?: string; type?: string };
    from: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    date: number;
    invite_link?: { invite_link?: string };
  };
  chat_member?: {
    chat: { id: number; title?: string; username?: string; type?: string };
    new_chat_member: {
      user: { id: number; username?: string };
      status: string;
    };
  };
}

export interface TelegramCallResult<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

export interface BotDependencies {
  store: BotStore;
  botUsername: string;
  isAdminUser?: (telegramUserId: number) => boolean | Promise<boolean>;
  adminDeps?: BotAdminDeps;
  telegramCall: <T = unknown>(method: string, body?: Record<string, unknown>) => Promise<TelegramCallResult<T>>;
  sendWelcomePhoto?: (
    chatId: number,
    caption: string,
    replyMarkup?: { inline_keyboard: InlineButton[][] }
  ) => Promise<TelegramCallResult>;
  sendMoviePosterPhoto?: (
    chatId: number,
    posterUrl: string,
    caption: string,
    replyMarkup?: { inline_keyboard: InlineButton[][] }
  ) => Promise<TelegramCallResult>;
  recordMovieWatch?: (telegramUserId: number, movieId: string) => Promise<void>;
  loadMovies: () => Promise<PublicCatalogMovie[]>;
  loadCategories: () => Promise<PublicCategory[]>;
  loadMandatoryChannels: () => Promise<PublicMandatoryChannel[]>;
  log: (level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>) => void;
}

const MOVIES_PER_PAGE = 8;

export const FILMPLAYX_WELCOME_CAPTION_UZ = [
  '🎬 FILMPLAYX ga xush kelibsiz!',
  '',
  'Eng sara kinolar bir joyda!',
  'O‘zingizga yoqqan kinoni tanlang va tomosha qilishni boshlang.',
  '',
  '🍿 Yoqimli tomosha!',
].join('\n');

export const FILMPLAYX_ADMIN_DENIED_UZ = ADMIN_DENIED_TEXT;

export function isSafeTelegramUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    return (
      u.protocol === 'https:' &&
      (u.hostname === 't.me' || u.hostname === 'telegram.me') &&
      u.pathname.length > 1
    );
  } catch {
    return false;
  }
}

export function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    return u.protocol === 'https:' && u.hostname.includes('.');
  } catch {
    return false;
  }
}

export function isStrictTelegramPostUrl(rawUrl: string): boolean {
  try {
    const u = new URL((rawUrl || '').trim());
    if (u.protocol !== 'https:' || (u.hostname !== 't.me' && u.hostname !== 'telegram.me')) {
      return false;
    }
    const seg = u.pathname.split('/').filter(Boolean);
    if (seg.length === 3 && seg[0] === 'c') {
      return /^\d{5,20}$/.test(seg[1]) && /^\d+$/.test(seg[2]) && Number(seg[2]) > 0;
    }
    if (seg.length === 2) {
      return /^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(seg[0]) && /^\d+$/.test(seg[1]) && Number(seg[1]) > 0;
    }
    return false;
  } catch {
    return false;
  }
}

export function isAdminCommand(text: string): boolean {
  return /^\/admin(?:@[a-zA-Z0-9_]+)?(?:\s|$)/i.test((text || '').trim());
}

function parseStartCommand(text: string): { isStart: boolean; referralParam: string } {
  const match = text.match(/^\/start(?:@[a-zA-Z0-9_]+)?(?:\s+([a-zA-Z0-9_\-]+))?/);
  if (!match) return { isStart: false, referralParam: '' };
  const rawParam = match[1] || '';
  const referralParam = rawParam.startsWith('ref_') ? rawParam.slice(4) : rawParam;
  return { isStart: true, referralParam };
}

function buildMainMenuKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [
      [
        { text: '🎬 Kinolar', callback_data: 'usr:mv_ls:0' },
        { text: '🔎 Kino qidirish', callback_data: 'usr:srch' },
      ],
      [
        { text: '📂 Kategoriyalar', callback_data: 'usr:cats' },
        { text: '⭐ Sevimlilar', callback_data: 'usr:favs:0' },
      ],
    ],
  };
}

function buildMovieDetailKeyboard(
  movieId: string,
  isFav: boolean,
  backCallback = 'usr:mv_ls:0'
): { inline_keyboard: InlineButton[][] } {
  const safeId = movieId.slice(0, 50);
  return {
    inline_keyboard: [
      [{ text: '🎬 Kinoni ko‘rish', callback_data: `usr:watch:${safeId}` }],
      [
        {
          text: isFav ? '💔 Sevimlilardan o‘chirish' : '⭐ Sevimlilarga qo‘shish',
          callback_data: `usr:fav_t:${safeId}`,
        },
      ],
      [
        { text: '⬅️ Orqaga', callback_data: backCallback },
        { text: '🏠 Bosh menyu', callback_data: 'usr:home' },
      ],
    ],
  };
}

async function loadEffectiveCategories(deps: BotDependencies): Promise<PublicCategory[]> {
  const list = await deps.loadCategories();
  if (list.length > 0) return list;
  return DEFAULT_UZBEK_CATEGORIES.map((c) => ({ ...c }));
}

export async function checkUserSubscriptions(
  deps: BotDependencies,
  telegramUserId: number
): Promise<{
  subscribedAll: boolean;
  missing: MissingMandatoryChannelResult[];
  checked: number;
  hasPendingRequest: boolean;
  configErrors: Array<{ channelId: string; error: string }>;
}> {
  const channels = await deps.loadMandatoryChannels();
  if (channels.length === 0) {
    return { subscribedAll: true, missing: [], checked: 0, hasPendingRequest: false, configErrors: [] };
  }

  const missing: MissingMandatoryChannelResult[] = [];
  const configErrors: Array<{ channelId: string; error: string }> = [];
  let hasPendingRequest = false;

  for (const ch of channels) {
    const resp = await deps.telegramCall<{ status?: string }>('getChatMember', {
      chat_id: ch.channelId,
      user_id: telegramUserId,
    });

    if (!resp.ok) {
      const desc = resp.description || 'Unknown getChatMember error';
      deps.log('warn', 'subscription_check_api_error', { channelId: ch.channelId, error: desc });
      const isConfigErr = /chat not found|bot is not a member|member list is inaccessible|need administrator|forbidden/i.test(desc);
      if (isConfigErr) configErrors.push({ channelId: ch.channelId, error: desc });
      const isPending =
        typeof deps.store.hasPendingJoinRequest === 'function'
          ? await deps.store.hasPendingJoinRequest(ch.channelId, telegramUserId, ch.username)
          : false;
      if (isPending) hasPendingRequest = true;
      missing.push({
        ...ch,
        status: isPending ? 'pending_approval' : isConfigErr ? 'config_error' : 'not_subscribed',
      });
      continue;
    }

    const status = resp.result?.status;
    if (status === 'member' || status === 'administrator' || status === 'creator') {
      if (typeof deps.store.clearJoinRequest === 'function') {
        await deps.store.clearJoinRequest(ch.channelId, telegramUserId, ch.username).catch(() => {});
      }
      continue;
    }

    const isPending =
      typeof deps.store.hasPendingJoinRequest === 'function'
        ? await deps.store.hasPendingJoinRequest(ch.channelId, telegramUserId, ch.username)
        : false;
    if (isPending) hasPendingRequest = true;
    missing.push({ ...ch, status: isPending ? 'pending_approval' : 'not_subscribed' });
  }

  const subscribedAll = missing.length === 0;
  await deps.store.setSubscriptionStatus(telegramUserId, subscribedAll);
  return { subscribedAll, missing, checked: channels.length, hasPendingRequest, configErrors };
}

function buildSubscriptionPrompt(
  missing: MissingMandatoryChannelResult[],
  hasPendingRequest: boolean
): { text: string; reply_markup: { inline_keyboard: InlineButton[][] } } {
  const rows: InlineButton[][] = [];
  for (const ch of missing) {
    if (isSafeTelegramUrl(ch.inviteUrl)) {
      rows.push([{ text: `📢 ${ch.title}`.slice(0, 56), url: ch.inviteUrl }]);
    }
  }
  rows.push([{ text: '✅ Obunani tekshirish', callback_data: 'usr:chk_sub' }]);
  rows.push([{ text: '🏠 Bosh menyu', callback_data: 'usr:home' }]);

  const lines = missing.map((ch, idx) => `${idx + 1}. ${ch.title}`);
  const text = hasPendingRequest
    ? [
        '⏳ Arizangiz ko‘rib chiqilmoqda. Kanal administratori tasdiqlashini kuting.',
        '',
        ...lines,
      ].join('\n')
    : [
        '🔒 Filmni tomosha qilish uchun quyidagi majburiy kanallarga obuna bo‘ling:',
        '',
        ...lines,
        '',
        'Obuna bo‘lgach, «✅ Obunani tekshirish» tugmasini bosing.',
      ].join('\n');

  return { text, reply_markup: { inline_keyboard: rows } };
}

async function sendWelcomeHome(
  deps: BotDependencies,
  chatId: number
): Promise<'photo' | 'text' | 'failed'> {
  const replyMarkup = buildMainMenuKeyboard();
  if (deps.sendWelcomePhoto) {
    const photoResp = await deps.sendWelcomePhoto(chatId, FILMPLAYX_WELCOME_CAPTION_UZ, replyMarkup);
    if (photoResp.ok) return 'photo';
    deps.log('warn', 'welcome_photo_fallback_to_text', {
      chatId,
      error: photoResp.description || 'sendPhoto failed',
    });
  }
  const msgResp = await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: FILMPLAYX_WELCOME_CAPTION_UZ,
    reply_markup: replyMarkup,
  });
  return msgResp.ok ? 'text' : 'failed';
}

async function sendMoviesPage(
  deps: BotDependencies,
  chatId: number,
  page: number,
  options?: { categoryId?: string; searchQuery?: string; favoritesOnly?: boolean; user?: BotUserRecord }
): Promise<void> {
  const [allMovies, categories] = await Promise.all([
    deps.loadMovies(),
    loadEffectiveCategories(deps),
  ]);

  let filtered = [...allMovies].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  let heading = '🎬 FILMPLAYX — BARCHA KINOLAR';
  let navPrefix = 'usr:mv_ls:';

  if (options?.favoritesOnly) {
    const favSet = new Set(options.user?.favoriteMovieIds || []);
    filtered = filtered.filter((m) => favSet.has(m.id));
    heading = '⭐ SEVIMLI KINOLARINGIZ';
    navPrefix = 'usr:favs:';
  } else if (options?.categoryId) {
    const cat = categories.find((c) => c.id === options.categoryId || c.slug === options.categoryId);
    filtered = filtered.filter(
      (m) => m.categoryIds.includes(options.categoryId!) || (cat ? m.categoryIds.includes(cat.id) : false)
    );
    heading = `📂 ${(cat?.nameUz || options.categoryId).toUpperCase()}`;
    navPrefix = `usr:cat:${options.categoryId}:`;
  } else if (options?.searchQuery) {
    const q = options.searchQuery.trim().toLowerCase();
    filtered = filtered.filter(
      (m) =>
        (m.titleUz || '').toLowerCase().includes(q) ||
        (m.titleRu || '').toLowerCase().includes(q) ||
        (m.code || '').toLowerCase() === q ||
        (m.code || '').toLowerCase().includes(q)
    );
    heading = `🔎 QIDIRUV: «${options.searchQuery.trim()}»`;
    navPrefix = 'usr:mv_ls:';
  }

  if (filtered.length === 0) {
    const emptyText = options?.favoritesOnly
      ? '⭐ Sevimlilar ro‘yxatingiz bo‘sh.\n\nYoqqan film kartochkasida «⭐ Sevimlilarga qo‘shish» tugmasini bosing.'
      : options?.searchQuery
      ? `🔎 «${options.searchQuery.trim()}» bo‘yicha film topilmadi.\n\nBoshqa nom yoki film kodini yuborib ko‘ring.`
      : options?.categoryId
      ? '📂 Bu kategoriyada hozircha filmlar yo‘q.'
      : '🎬 Katalogda hozircha filmlar yo‘q.';
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: emptyText,
      reply_markup: {
        inline_keyboard: [
          ...(options?.searchQuery ? [[{ text: '🔎 Qayta qidirish', callback_data: 'usr:srch' }]] : []),
          [
            { text: '🎬 Kinolar', callback_data: 'usr:mv_ls:0' },
            { text: '🏠 Bosh menyu', callback_data: 'usr:home' },
          ],
        ],
      },
    });
    return;
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / MOVIES_PER_PAGE));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = filtered.slice(safePage * MOVIES_PER_PAGE, (safePage + 1) * MOVIES_PER_PAGE);

  const rows: InlineButton[][] = slice.map((m) => {
    const ratingStr = m.editorialRating ? ` · ⭐${m.editorialRating}` : '';
    return [
      {
        text: `🎬 ${m.titleUz || m.titleRu} (${m.releaseYear})${ratingStr}`.slice(0, 60),
        callback_data: `usr:mv:${m.id.slice(0, 50)}`,
      },
    ];
  });

  if (!options?.searchQuery && totalPages > 1) {
    const navRow: InlineButton[] = [];
    if (safePage > 0) navRow.push({ text: '⬅️ Oldingi', callback_data: `${navPrefix}${safePage - 1}` });
    if (safePage < totalPages - 1) navRow.push({ text: 'Keyingi ➡️', callback_data: `${navPrefix}${safePage + 1}` });
    if (navRow.length > 0) rows.push(navRow);
  }

  rows.push([
    ...(options?.categoryId ? [{ text: '📂 Kategoriyalar', callback_data: 'usr:cats' }] : []),
    { text: '🏠 Bosh menyu', callback_data: 'usr:home' },
  ]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: `${heading}\nTopildi: ${filtered.length} ta | Sahifa: ${safePage + 1}/${totalPages}\n\nKo‘rish uchun filmni tanlang:`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMovieDetailCard(
  deps: BotDependencies,
  chatId: number,
  userId: number,
  movieId: string
): Promise<boolean> {
  const [movies, categories, user] = await Promise.all([
    deps.loadMovies(),
    loadEffectiveCategories(deps),
    deps.store.getUser(userId),
  ]);
  const movie = movies.find((m) => m.id === movieId);
  if (!movie) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⚠️ Film topilmadi yoki o‘chirilgan.',
      reply_markup: {
        inline_keyboard: [
          [{ text: '🎬 Kinolar', callback_data: 'usr:mv_ls:0' }],
          [{ text: '🏠 Bosh menyu', callback_data: 'usr:home' }],
        ],
      },
    });
    return false;
  }

  const isFav = Boolean(user?.favoriteMovieIds?.includes(movie.id));
  const genres = movie.categoryIds
    .map((cid) => categories.find((c) => c.id === cid || c.slug === cid)?.nameUz)
    .filter(Boolean)
    .join(', ');
  const ratingText = movie.editorialRating
    ? `${movie.editorialRating.toFixed(1)} / 10`
    : movie.averageRating > 0
    ? `${movie.averageRating.toFixed(1)} / 5`
    : '—';
  const rawDesc = (movie.descriptionUz || movie.descriptionRu || '').trim();
  const shortDesc = rawDesc.length > 480 ? `${rawDesc.slice(0, 477)}...` : rawDesc;

  const caption = [
    `🎬 ${movie.titleUz || movie.titleRu}`,
    '',
    `📅 Yil: ${movie.releaseYear || '—'}`,
    `🎭 Janr: ${genres || '—'}`,
    `🗣 Til: ${movie.language || "O'zbekcha"}`,
    `⭐ Reyting: ${ratingText}`,
    movie.code ? `🔖 Kod: ${movie.code}` : '',
    ...(shortDesc ? ['', shortDesc] : []),
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .slice(0, 1020);

  const replyMarkup = buildMovieDetailKeyboard(movie.id, isFav);

  if (movie.posterUrl && deps.sendMoviePosterPhoto) {
    const r = await deps.sendMoviePosterPhoto(chatId, movie.posterUrl, caption, replyMarkup);
    if (r.ok) return true;
  }

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: caption,
    reply_markup: replyMarkup,
  });
  return true;
}

async function handleWatchMovie(
  deps: BotDependencies,
  chatId: number,
  userId: number,
  movieId: string
): Promise<string> {
  const sub = await checkUserSubscriptions(deps, userId);
  if (!sub.subscribedAll) {
    const prompt = buildSubscriptionPrompt(sub.missing, sub.hasPendingRequest);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: prompt.text,
      reply_markup: prompt.reply_markup,
    });
    return 'subscription_required';
  }

  const movies = await deps.loadMovies();
  const movie = movies.find((m) => m.id === movieId);
  if (!movie) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⚠️ Film topilmadi.',
      reply_markup: { inline_keyboard: [[{ text: '🎬 Kinolar', callback_data: 'usr:mv_ls:0' }]] },
    });
    return 'movie_not_found';
  }

  if (deps.recordMovieWatch) {
    await deps.recordMovieWatch(userId, movie.id).catch(() => {});
  } else {
    await deps.store.recordViewingHistory(userId, movie.id).catch(() => {});
  }

  if (movie.telegramVideoFileId && movie.deliveryMode === 'bot_video') {
    const r = await deps.telegramCall('sendVideo', {
      chat_id: chatId,
      video: movie.telegramVideoFileId,
      caption: `🎬 ${movie.titleUz || movie.titleRu} (${movie.releaseYear})`.slice(0, 1020),
    });
    if (r.ok) return 'video_sent';
  }

  if (!isStrictTelegramPostUrl(movie.telegramPostUrl)) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⚠️ Ushbu film uchun to‘g‘ri Telegram kanal post havolasi kiritilmagan.',
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `usr:mv:${movie.id.slice(0, 50)}` }]] },
    });
    return 'invalid_movie_url';
  }

  const isPrivatePost = movie.telegramPostUrl.includes('/c/');
  const note = isPrivatePost
    ? '\n\n🔒 Eslatma: Bu film yopiq kanalda joylashgan. Agar post ochilmasa, kanal aʼzosi ekanligingizni tekshiring.'
    : '';

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: `🎬 ${movie.titleUz || movie.titleRu} (${movie.releaseYear})\n\nTomosha qilish uchun pastdagi tugmani bosing:${note}`,
    reply_markup: {
      inline_keyboard: [
        [{ text: '▶️ Kanalda ochish', url: movie.telegramPostUrl }],
        [
          { text: '⬅️ Orqaga', callback_data: `usr:mv:${movie.id.slice(0, 50)}` },
          { text: '🏠 Bosh menyu', callback_data: 'usr:home' },
        ],
      ],
    },
  });
  return 'movie_link_sent';
}

async function sendCategoriesList(deps: BotDependencies, chatId: number): Promise<void> {
  const categories = await loadEffectiveCategories(deps);
  const rows: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const c of categories.slice(i, i + 2)) {
      row.push({
        text: `📂 ${c.nameUz}`.slice(0, 30),
        callback_data: `usr:cat:${c.id.slice(0, 42)}:0`,
      });
    }
    rows.push(row);
  }
  rows.push([{ text: '🏠 Bosh menyu', callback_data: 'usr:home' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: '📂 KATEGORIYALAR\n\nO‘zingizga yoqqan janrni tanlang:',
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendAdminChatFallback(
  deps: BotDependencies,
  chatId: number,
  userId: number,
  chatType?: string
): Promise<'sent' | 'denied' | 'group_redirect'> {
  if (deps.adminDeps) {
    return sendAdminHome(deps.adminDeps, chatId, userId, chatType);
  }
  const isAdmin = Boolean(await deps.isAdminUser?.(userId));
  if (!isAdmin) {
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: FILMPLAYX_ADMIN_DENIED_UZ });
    return 'denied';
  }
  await deps.telegramCall('sendMessage', { chat_id: chatId, text: '🔐 FILMPLAYX — Admin panel.' });
  return 'sent';
}

export async function handleTelegramUpdate(
  deps: BotDependencies,
  update: TelegramUpdate
): Promise<{ status: string }> {
  // 1. Deduplicate Telegram retries
  if (typeof update.update_id === 'number') {
    const isFresh = await deps.store.markUpdateProcessed(update.update_id);
    if (!isFresh) {
      deps.log('info', 'duplicate_update_skipped', { updateId: update.update_id });
      return { status: 'duplicate' };
    }
  }

  try {
    // 2. Track Telegram join requests (never auto-approve)
    if (update.chat_join_request) {
      const jr = update.chat_join_request;
      if (typeof deps.store.recordJoinRequest === 'function') {
        await deps.store.recordJoinRequest({
          channelId: String(jr.chat.id),
          channelUsername: jr.chat.username,
          userId: jr.from.id,
          inviteLink: jr.invite_link?.invite_link,
        });
      }
      return { status: 'join_request_recorded' };
    }

    // 3. Clear pending join request once status settles
    if (update.chat_member) {
      const cm = update.chat_member;
      const memberStatus = cm.new_chat_member?.status;
      const memberUserId = cm.new_chat_member?.user?.id;
      if (
        memberUserId &&
        ['member', 'administrator', 'creator', 'left', 'kicked'].includes(memberStatus)
      ) {
        if (typeof deps.store.clearJoinRequest === 'function') {
          await deps.store.clearJoinRequest(String(cm.chat.id), memberUserId, cm.chat.username);
        }
      }
      return { status: 'chat_member_processed' };
    }

    // 4. Callback queries (admin adm:* and user usr:*)
    if (update.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message?.chat.id;
      const userId = cb.from.id;
      const cbData = (cb.data || '').trim();

      if (cbData.startsWith('adm:') && deps.adminDeps) {
        return handleAdminCallback(deps.adminDeps, cb);
      }

      if (!chatId) {
        await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
        return { status: 'ignored_no_chat' };
      }

      await deps.store.upsertUserOnActivity({
        telegramUserId: userId,
        chatId,
        firstName: cb.from.first_name,
        lastName: cb.from.last_name,
        username: cb.from.username,
        languageCode: cb.from.language_code,
      });

      if (cbData.startsWith('usr:fav_t:')) {
        const movieId = cbData.slice('usr:fav_t:'.length);
        const user = await deps.store.getUser(userId);
        const wasFav = Boolean(user?.favoriteMovieIds?.includes(movieId));
        if (wasFav) await deps.store.removeFavorite(userId, movieId);
        else await deps.store.addFavorite(userId, movieId);
        await deps.telegramCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text: wasFav ? 'Sevimlilardan o‘chirildi' : 'Sevimlilarga qo‘shildi ⭐',
        }).catch(() => {});
        if (cb.message?.message_id) {
          await deps.telegramCall('editMessageReplyMarkup', {
            chat_id: chatId,
            message_id: cb.message.message_id,
            reply_markup: buildMovieDetailKeyboard(movieId, !wasFav),
          }).catch(() => {});
        }
        return { status: wasFav ? 'favorite_removed' : 'favorite_added' };
      }

      await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});

      if (cbData === 'usr:home') {
        await deps.store.clearUserSession(userId);
        await sendWelcomeHome(deps, chatId);
        return { status: 'home_shown' };
      }
      if (cbData === 'usr:srch') {
        await deps.store.setUserSession(userId, 'search');
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '🔎 KINO QIDIRISH\n\nFilm nomini yoki kodini (masalan: PX-1001) yuboring:',
          reply_markup: { inline_keyboard: [[{ text: '❌ Bekor qilish', callback_data: 'usr:home' }]] },
        });
        return { status: 'search_prompt_shown' };
      }
      if (cbData === 'usr:cats') {
        await deps.store.clearUserSession(userId);
        await sendCategoriesList(deps, chatId);
        return { status: 'categories_shown' };
      }
      if (cbData.startsWith('usr:cat:')) {
        const rest = cbData.slice('usr:cat:'.length);
        const sep = rest.lastIndexOf(':');
        const catId = sep > -1 ? rest.slice(0, sep) : rest;
        const page = sep > -1 ? Number(rest.slice(sep + 1)) || 0 : 0;
        await sendMoviesPage(deps, chatId, page, { categoryId: catId });
        return { status: 'category_movies_shown' };
      }
      if (cbData.startsWith('usr:mv_ls:')) {
        const page = Number(cbData.slice('usr:mv_ls:'.length)) || 0;
        await sendMoviesPage(deps, chatId, page);
        return { status: 'movies_list_shown' };
      }
      if (cbData.startsWith('usr:favs:')) {
        const page = Number(cbData.slice('usr:favs:'.length)) || 0;
        const user = await deps.store.getUser(userId);
        await sendMoviesPage(deps, chatId, page, { favoritesOnly: true, user: user || undefined });
        return { status: 'favorites_shown' };
      }
      if (cbData.startsWith('usr:mv:')) {
        const movieId = cbData.slice('usr:mv:'.length);
        await sendMovieDetailCard(deps, chatId, userId, movieId);
        return { status: 'movie_detail_shown' };
      }
      if (cbData.startsWith('usr:watch:')) {
        const movieId = cbData.slice('usr:watch:'.length);
        const res = await handleWatchMovie(deps, chatId, userId, movieId);
        return { status: res };
      }
      if (cbData === 'usr:chk_sub') {
        const sub = await checkUserSubscriptions(deps, userId);
        if (sub.subscribedAll) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text: '✅ Obuna tasdiqlandi! Endi istalgan filmni tomosha qilishingiz mumkin.',
            reply_markup: buildMainMenuKeyboard(),
          });
          return { status: 'subscription_verified' };
        }
        const prompt = buildSubscriptionPrompt(sub.missing, sub.hasPendingRequest);
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: prompt.text,
          reply_markup: prompt.reply_markup,
        });
        return { status: 'subscription_still_missing' };
      }

      if (cbData === 'open_admin') {
        const adminResult = await sendAdminChatFallback(deps, chatId, userId, 'private');
        return { status: adminResult === 'denied' ? 'admin_denied' : 'admin_panel_shown' };
      }

      await sendWelcomeHome(deps, chatId);
      return { status: 'home_shown' };
    }

    // 5. Messages
    const msg = update.message;
    if (!msg?.from) return { status: 'ignored_no_sender' };

    const chatId = msg.chat.id;
    const chatType = msg.chat.type;
    const isPrivate = !chatType || chatType === 'private';
    const userId = msg.from.id;
    const rawText = (msg.text || '').trim();
    const isAdminCmd = isAdminCommand(rawText);
    const startParsed = rawText ? parseStartCommand(rawText) : { isStart: false, referralParam: '' };
    const isStartAdminLink = startParsed.isStart && startParsed.referralParam.toLowerCase() === 'admin';

    const { isNew } = await deps.store.upsertUserOnActivity({
      telegramUserId: userId,
      chatId,
      firstName: msg.from.first_name,
      lastName: msg.from.last_name,
      username: msg.from.username,
      languageCode: msg.from.language_code,
      isStartCommand: startParsed.isStart,
      referralParam: isStartAdminLink ? undefined : startParsed.referralParam,
    });

    if (isAdminCmd) {
      await deps.store.clearUserSession(userId);
      const adminResult = await sendAdminChatFallback(deps, chatId, userId, chatType);
      return { status: adminResult === 'denied' ? 'admin_denied' : 'admin_panel_shown' };
    }

    if (isStartAdminLink) {
      if (await deps.isAdminUser?.(userId)) {
        await sendAdminChatFallback(deps, chatId, userId, chatType);
        return { status: 'admin_panel_shown' };
      }
    }

    if (startParsed.isStart) {
      await deps.store.clearUserSession(userId);
      await deps.store.clearAdminSession(userId);
      const delivery = await sendWelcomeHome(deps, chatId);
      deps.log('info', 'bot_start_welcome_sent', { userId, isNew, delivery });
      return { status: 'start_welcome_shown' };
    }

    // Active admin wizard intercepts admin messages in private chat
    if (deps.adminDeps) {
      const wizard = await handleAdminWizardMessage(deps.adminDeps, msg);
      if (wizard.handled) return { status: wizard.status || 'admin_wizard_handled' };
    }

    // User search session OR direct title/code query in private chat
    if (isPrivate && rawText && !rawText.startsWith('/')) {
      const userSession = await deps.store.getUserSession(userId);
      await deps.store.addSearchHistory(
        userId,
        rawText,
        /^PX-\d+/i.test(rawText) ? 'code' : 'title'
      );
      if (userSession?.flow === 'search') {
        await deps.store.clearUserSession(userId);
      }
      await sendMoviesPage(deps, chatId, 0, { searchQuery: rawText });
      return { status: 'movie_search_results_shown' };
    }

    await sendWelcomeHome(deps, chatId);
    return { status: 'home_shown' };
  } catch (err) {
    deps.log('error', 'update_handler_exception', {
      updateId: update.update_id,
      error: (err as Error).message,
    });
    const fallbackChatId = update.message?.chat.id || update.callback_query?.message?.chat.id;
    if (fallbackChatId) {
      await sendWelcomeHome(deps, fallbackChatId).catch(() => {});
    }
    return { status: 'error' };
  }
}
