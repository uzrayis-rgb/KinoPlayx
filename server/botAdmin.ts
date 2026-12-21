import type { AdminSessionRecord, BotStore } from './botStore.ts';
import type {
  InlineButton,
  MandatoryChannelType,
  PublicCategory,
  PublicMandatoryChannel,
  TelegramCallResult,
} from './telegramBot.ts';

export const ADMIN_DENIED_TEXT = '⛔ Sizda administrator huquqi yo‘q.';
export const MAIN_ADMIN_ONLY_TEXT = '⛔ Bu bo‘lim faqat asosiy administrator uchun.';

export const DEFAULT_UZBEK_CATEGORIES: Array<{
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  sortOrder: number;
}> = [
  { id: 'jangari', slug: 'jangari', nameUz: 'Jangari', nameRu: 'Боевик', sortOrder: 1 },
  { id: 'komediya', slug: 'komediya', nameUz: 'Komediya', nameRu: 'Комедия', sortOrder: 2 },
  { id: 'drama', slug: 'drama', nameUz: 'Drama', nameRu: 'Драма', sortOrder: 3 },
  { id: 'qorqinchli', slug: 'qorqinchli', nameUz: 'Qo‘rqinchli', nameRu: 'Ужасы', sortOrder: 4 },
  { id: 'sarguzasht', slug: 'sarguzasht', nameUz: 'Sarguzasht', nameRu: 'Приключения', sortOrder: 5 },
  { id: 'fantastika', slug: 'fantastika', nameUz: 'Fantastika', nameRu: 'Фантастика', sortOrder: 6 },
  { id: 'romantika', slug: 'romantika', nameUz: 'Romantika', nameRu: 'Романтика', sortOrder: 7 },
  { id: 'triller', slug: 'triller', nameUz: 'Triller', nameRu: 'Триллер', sortOrder: 8 },
  { id: 'multfilm', slug: 'multfilm', nameUz: 'Multfilm', nameRu: 'Мультфильм', sortOrder: 9 },
  { id: 'hujjatli', slug: 'hujjatli', nameUz: 'Hujjatli', nameRu: 'Документальный', sortOrder: 10 },
];

export interface AdminMovieRecord {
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
  posterUrl: string;
  telegramChannelId: string;
  telegramMessageId: number;
  telegramPostUrl: string;
  telegramVideoFileId?: string;
  deliveryMode?: 'channel_post' | 'bot_video';
  viewsCount?: number;
  telegramOpensCount?: number;
  averageRating?: number;
  ratingCount?: number;
  createdAt?: string;
}

export interface AdminChannelRecord extends PublicMandatoryChannel {
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MovieChannelRecord {
  id: string;
  title: string;
  channelId: string;
  username?: string;
  inviteUrl?: string;
  channelType: 'public' | 'private';
  categoryId?: string;
  isActive: boolean;
  isDefault?: boolean;
  isMandatory?: boolean;
  memberCount?: number;
  botIsAdmin?: boolean;
  detectedStatus?: string;
  verificationNote?: string;
  lastCheckedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BotSettingsRecord {
  siteName: string;
  primaryMovieChannelUrl?: string;
  botUsername?: string;
  updatedAt?: string;
}

export interface BotAdminMessage {
  message_id?: number;
  chat: { id: number; type?: string };
  from?: {
    id: number;
    first_name?: string;
    last_name?: string;
    username?: string;
  };
  text?: string;
  caption?: string;
  photo?: Array<{ file_id: string; file_size?: number; width?: number; height?: number }>;
  video?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number; duration?: number };
  document?: { file_id: string; file_name?: string; mime_type?: string; file_size?: number };
}

export interface BotAdminCallback {
  id: string;
  from: { id: number; first_name?: string; username?: string };
  message?: { chat: { id: number; type?: string }; message_id?: number };
  data?: string;
}

export interface BotAdminDeps {
  store: BotStore;
  botUsername: string;
  isMainAdmin: (userId: number) => boolean;
  isAnyAdmin: (userId: number) => Promise<boolean>;
  telegramCall: <T = unknown>(method: string, body?: Record<string, unknown>) => Promise<TelegramCallResult<T>>;
  downloadTelegramPhoto: (fileId: string) => Promise<{ ok: true; url: string } | { ok: false; error: string }>;
  parseTelegramPostUrl: (rawUrl: string) => { normalizedUrl: string; channelId: string; messageId: number } | null;
  isSafeHttpsUrl: (rawUrl: string) => boolean;
  isSafeTelegramUrl: (rawUrl: string) => boolean;
  loadAllMovies: () => Promise<AdminMovieRecord[]>;
  loadCategories: () => Promise<PublicCategory[]>;
  loadAllChannels: () => Promise<AdminChannelRecord[]>;
  loadMovieChannels: () => Promise<MovieChannelRecord[]>;
  getSettings: () => Promise<BotSettingsRecord>;
  updateSettings: (
    patch: Partial<{ siteName: string; primaryMovieChannelUrl: string }>
  ) => Promise<{ ok: true; settings: BotSettingsRecord } | { ok: false; error: string }>;
  saveMovie: (input: {
    id?: string;
    titleUz: string;
    descriptionUz: string;
    releaseYear: number;
    language: string;
    categoryIds: string[];
    quality: string;
    editorialRating?: number;
    movieChannelDocId?: string;
    posterUrl: string;
    telegramPostUrl: string;
    telegramChannelId: string;
    telegramMessageId: number;
    telegramVideoFileId?: string;
    deliveryMode: 'channel_post' | 'bot_video';
  }) => Promise<{ ok: true; movie: AdminMovieRecord } | { ok: false; error: string }>;
  updateMovieField: (
    movieId: string,
    patch: Partial<{
      titleUz: string;
      titleRu: string;
      descriptionUz: string;
      descriptionRu: string;
      releaseYear: number;
      language: string;
      categoryIds: string[];
      quality: string;
      editorialRating: number;
      movieChannelDocId: string;
      posterUrl: string;
      telegramPostUrl: string;
      telegramChannelId: string;
      telegramMessageId: number;
      telegramVideoFileId: string;
      deliveryMode: 'channel_post' | 'bot_video';
    }>
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteMovie: (movieId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  saveCategory: (input: {
    id?: string;
    nameUz: string;
    nameRu?: string;
    sortOrder?: number;
  }) => Promise<{ ok: true; category: PublicCategory } | { ok: false; error: string }>;
  deleteCategory: (categoryId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  seedDefaultCategories: () => Promise<{ ok: true; added: number; total: number } | { ok: false; error: string }>;
  saveChannel: (input: {
    id?: string;
    title: string;
    channelId: string;
    inviteUrl: string;
    channelType: MandatoryChannelType;
    isEnabled?: boolean;
  }) => Promise<{ ok: true; channel: AdminChannelRecord } | { ok: false; error: string }>;
  toggleChannel: (channelId: string, isEnabled: boolean) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteChannel: (channelId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  saveMovieChannel: (input: {
    id?: string;
    title: string;
    channelId: string;
    username?: string;
    inviteUrl?: string;
    channelType: 'public' | 'private';
    categoryId?: string;
    isActive?: boolean;
    isDefault?: boolean;
    isMandatory?: boolean;
    memberCount?: number;
    botIsAdmin?: boolean;
    detectedStatus?: string;
    verificationNote?: string;
    lastCheckedAt?: string;
  }) => Promise<{ ok: true; channel: MovieChannelRecord } | { ok: false; error: string }>;
  setDefaultMovieChannel: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  toggleMovieChannel: (id: string, isActive: boolean) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteMovieChannel: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  recordBroadcast: (input: {
    text: string;
    hasPhoto: boolean;
    sentCount: number;
    failedCount: number;
    totalCount: number;
    createdBy: string;
  }) => Promise<void>;
  getStatsExtras: () => Promise<{ botMode: string; storageMode: string; pendingJoinRequests: number }>;
  log: (level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>) => void;
}

const PAGE_SIZE = 8;

const LANGUAGE_MAP: Record<string, string> = {
  uz: "O'zbekcha",
  ru: 'Ruscha',
  en: 'Inglizcha',
  tr: 'Turkcha',
  ko: 'Koreyscha',
  hi: 'Hindcha',
};

const QUALITY_MAP: Record<string, string> = {
  '4k': '4K UHD',
  '1080p': 'Full HD 1080p',
  '720p': 'HD 720p',
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function channelTypeText(t?: MandatoryChannelType): string {
  if (t === 'join_request') return 'So‘rov (zayavka)';
  if (t === 'private') return 'Yopiq (taklif)';
  return 'Ochiq';
}

function movieChannelTypeText(t: 'public' | 'private'): string {
  return t === 'private' ? 'Yopiq kanal' : 'Ochiq kanal';
}

function cancelKeyboard(): { inline_keyboard: InlineButton[][] } {
  return { inline_keyboard: [[{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }]] };
}

// ==================== INTELLIGENT CHANNEL INPUT PARSER ====================
export interface ParsedChannelInput {
  kind: 'private_invite' | 'public_link' | 'channel_id' | 'unknown';
  raw: string;
  queryTarget?: string; // @username or -100...
  username?: string;
  inviteUrl?: string;
  detectedLabel: string;
}

export function parseChannelInput(rawInput: string): ParsedChannelInput {
  const raw = (rawInput || '').trim();
  if (!raw) {
    return { kind: 'unknown', raw, detectedLabel: 'Bo‘sh qiymat' };
  }

  // Telegram channel numeric ID (-1001234567890 or -123456789)
  if (/^-100\d{5,20}$/.test(raw) || /^-\d{6,20}$/.test(raw)) {
    return {
      kind: 'channel_id',
      raw,
      queryTarget: raw,
      detectedLabel: 'Telegram kanal ID',
    };
  }

  // @username handle
  if (/^@[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(raw)) {
    const username = raw.slice(1);
    return {
      kind: 'public_link',
      raw,
      queryTarget: `@${username}`,
      username,
      inviteUrl: `https://t.me/${username}`,
      detectedLabel: 'Ochiq kanal (@username)',
    };
  }

  // URL forms (t.me / telegram.me)
  let urlStr = raw;
  if (/^(t\.me|telegram\.me)\//i.test(urlStr)) {
    urlStr = `https://${urlStr}`;
  }
  try {
    const u = new URL(urlStr);
    if (u.protocol === 'https:' && (u.hostname === 't.me' || u.hostname === 'telegram.me')) {
      const cleanPath = u.pathname.replace(/\/+$/, '');
      const segments = cleanPath.split('/').filter(Boolean);

      // Private invitation link: https://t.me/+CODE or https://t.me/joinchat/CODE
      if (segments.length === 1 && /^\+[a-zA-Z0-9_-]{6,64}$/.test(segments[0])) {
        return {
          kind: 'private_invite',
          raw,
          inviteUrl: `https://t.me/${segments[0]}`,
          detectedLabel: 'Yopiq kanal taklif havolasi',
        };
      }
      if (segments.length === 2 && segments[0].toLowerCase() === 'joinchat' && /^[a-zA-Z0-9_-]{6,64}$/.test(segments[1])) {
        return {
          kind: 'private_invite',
          raw,
          inviteUrl: `https://t.me/joinchat/${segments[1]}`,
          detectedLabel: 'Yopiq kanal taklif havolasi',
        };
      }

      // Public channel link: https://t.me/examplechannel (ignore /c/ post links or /s/)
      if (
        segments.length === 1 &&
        /^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(segments[0]) &&
        !['joinchat', 'c', 's', 'share', 'addstickers'].includes(segments[0].toLowerCase())
      ) {
        const username = segments[0];
        return {
          kind: 'public_link',
          raw,
          queryTarget: `@${username}`,
          username,
          inviteUrl: `https://t.me/${username}`,
          detectedLabel: 'Ochiq kanal havolasi',
        };
      }
    }
  } catch {
    // fall through
  }

  return { kind: 'unknown', raw, detectedLabel: 'Nomaʼlum format' };
}

interface ChannelInspectionResult {
  canConnect: boolean;
  isPrivateInviteOnly?: boolean;
  detectedLabel: string;
  title: string;
  channelId: string;
  username?: string;
  inviteUrl?: string;
  channelType: 'public' | 'private';
  botStatus: string;
  botIsAdmin: boolean;
  memberCount?: number;
  verificationNote: string;
}

async function inspectChannelTarget(
  deps: BotAdminDeps,
  parsed: ParsedChannelInput,
  pendingInviteUrl?: string
): Promise<ChannelInspectionResult> {
  const cleanBot = (deps.botUsername || 'PlayxFilm_bot').replace(/^@/, '');

  if (parsed.kind === 'private_invite') {
    return {
      canConnect: false,
      isPrivateInviteOnly: true,
      detectedLabel: parsed.detectedLabel,
      title: '',
      channelId: '',
      inviteUrl: parsed.inviteUrl,
      channelType: 'private',
      botStatus: 'Tekshirib bo‘lmadi',
      botIsAdmin: false,
      verificationNote:
        `Telegram Bot API taklif havolasi orqali yopiq kanal nomi, ID si va bot holatini ko‘rishga ruxsat bermaydi. ` +
        `Bot kanalga avtomatik qo‘shilmaydi.\n\n` +
        `1) @${cleanBot} ni kanalga Administrator qilib qo‘shing.\n` +
        `2) Shu yerga kanalning -100... bilan boshlanuvchi ID sini yuboring — havola avtomatik biriktiriladi.`,
    };
  }

  if (parsed.kind === 'unknown' || !parsed.queryTarget) {
    return {
      canConnect: false,
      detectedLabel: 'Noto‘g‘ri format',
      title: '',
      channelId: '',
      channelType: 'public',
      botStatus: 'Tekshirilmadi',
      botIsAdmin: false,
      verificationNote:
        'Quyidagi formatlardan birini yuboring:\n' +
        '• https://t.me/kanal_nomi\n' +
        '• @kanal_nomi\n' +
        '• https://t.me/+MaxfiyKod\n' +
        '• -1001234567890',
    };
  }

  const me = await deps.telegramCall<{ id: number }>('getMe');
  if (!me.ok || !me.result?.id) {
    return {
      canConnect: false,
      detectedLabel: parsed.detectedLabel,
      title: '',
      channelId: parsed.queryTarget,
      inviteUrl: pendingInviteUrl || parsed.inviteUrl,
      channelType: parsed.kind === 'channel_id' ? 'private' : 'public',
      botStatus: 'Bot API xatoligi',
      botIsAdmin: false,
      verificationNote: me.description || 'Bot maʼlumotlarini olib bo‘lmadi.',
    };
  }

  const [chatResp, memberResp, countResp] = await Promise.all([
    deps.telegramCall<{ id?: number; title?: string; username?: string; type?: string }>('getChat', {
      chat_id: parsed.queryTarget,
    }),
    deps.telegramCall<{ status?: string; can_invite_users?: boolean }>('getChatMember', {
      chat_id: parsed.queryTarget,
      user_id: me.result.id,
    }),
    deps.telegramCall<number>('getChatMemberCount', { chat_id: parsed.queryTarget }),
  ]);

  if (!chatResp.ok || !chatResp.result) {
    return {
      canConnect: false,
      detectedLabel: parsed.detectedLabel,
      title: '',
      channelId: parsed.queryTarget,
      username: parsed.username,
      inviteUrl: pendingInviteUrl || parsed.inviteUrl,
      channelType: parsed.kind === 'channel_id' ? 'private' : 'public',
      botStatus: 'Kanalga kirish yo‘q',
      botIsAdmin: false,
      verificationNote:
        `Telegram ushbu kanal maʼlumotlarini qaytarmadi (${chatResp.description || 'chat not found'}).\n\n` +
        `Iltimos, kanal ID/havolasi to‘g‘riligini tekshiring va @${cleanBot} ni kanalga Administrator qilib qo‘shib, «🔄 Qayta tekshirish» tugmasini bosing.`,
    };
  }

  const chat = chatResp.result;
  const resolvedId = chat.id !== undefined ? String(chat.id) : parsed.queryTarget;
  const resolvedUsername = chat.username || parsed.username || undefined;
  const isPublic = Boolean(resolvedUsername);
  const channelType: 'public' | 'private' = isPublic ? 'public' : 'private';
  const title = (chat.title || resolvedUsername || resolvedId).slice(0, 120);
  const inviteUrl =
    pendingInviteUrl ||
    parsed.inviteUrl ||
    (resolvedUsername ? `https://t.me/${resolvedUsername}` : undefined);

  const memberStatus = memberResp.ok ? memberResp.result?.status || 'unknown' : 'not_accessible';
  const botIsAdmin = memberStatus === 'administrator' || memberStatus === 'creator';
  const memberCount =
    countResp.ok && typeof countResp.result === 'number' ? countResp.result : undefined;

  let statusLabel = 'Aniqlanmadi';
  let verificationNote = '';
  if (botIsAdmin) {
    statusLabel = memberStatus === 'creator' ? 'Asoschi (creator)' : 'Administrator ✅';
    verificationNote = 'Bot kanalga to‘liq ulangan va tekshiruvdan o‘tdi.';
  } else if (memberStatus === 'member') {
    statusLabel = 'Oddiy aʼzo (Admin emas ⚠️)';
    verificationNote = `Bot kanal aʼzosi, lekin Administrator emas. Obuna tekshiruvi va yopiq kanal havolalari ishlashi uchun @${cleanBot} ga Administrator huquqini bering.`;
  } else {
    statusLabel = 'Bot kanalga qo‘shilmagan ⚠️';
    verificationNote = `Telegram botning kanal aʼzoligini tasdiqlamadi (${memberResp.description || memberStatus}). @${cleanBot} ni kanalga Administrator qilib qo‘shing va «🔄 Qayta tekshirish» bosing.`;
  }

  return {
    canConnect: true,
    detectedLabel: isPublic ? 'Ochiq kanal' : 'Yopiq kanal',
    title,
    channelId: resolvedId,
    username: resolvedUsername,
    inviteUrl,
    channelType,
    botStatus: statusLabel,
    botIsAdmin,
    memberCount,
    verificationNote,
  };
}

function buildAdminHomeKeyboard(isMain: boolean): { inline_keyboard: InlineButton[][] } {
  if (!isMain) {
    return {
      inline_keyboard: [
        [
          { text: '🎬 Kino qo‘shish', callback_data: 'adm:add_mv' },
          { text: '📚 Barcha kinolar', callback_data: 'adm:ls_mv:0' },
        ],
        [
          { text: '✏️ Kinoni tahrirlash', callback_data: 'adm:ed_ls:0' },
          { text: '🗑 Kinoni o‘chirish', callback_data: 'adm:dl_ls:0' },
        ],
        [{ text: '📊 Statistika', callback_data: 'adm:stats' }],
      ],
    };
  }

  // Exact 9 main buttons requested for FILMPLAYX Admin Panel
  return {
    inline_keyboard: [
      [{ text: '🎬 Kino qo‘shish', callback_data: 'adm:add_mv' }],
      [
        { text: '📚 Barcha kinolar', callback_data: 'adm:ls_mv:0' },
        { text: '✏️ Kinoni tahrirlash', callback_data: 'adm:ed_ls:0' },
      ],
      [
        { text: '🗑 Kinoni o‘chirish', callback_data: 'adm:dl_ls:0' },
        { text: '📢 Kanallar boshqaruvi', callback_data: 'adm:mchs' },
      ],
      [
        { text: '📊 Statistika', callback_data: 'adm:stats' },
        { text: '👥 Foydalanuvchilar', callback_data: 'adm:usr' },
      ],
      [
        { text: '📣 Reklama yuborish', callback_data: 'adm:bc' },
        { text: '⚙️ Sozlamalar', callback_data: 'adm:set' },
      ],
    ],
  };
}

export async function sendAdminHome(
  deps: BotAdminDeps,
  chatId: number,
  userId: number,
  chatType?: string
): Promise<'sent' | 'denied' | 'group_redirect'> {
  const allowed = await deps.isAnyAdmin(userId);
  if (!allowed) {
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: ADMIN_DENIED_TEXT });
    deps.log('warn', 'bot_admin_denied', { userId, chatType: chatType || 'private' });
    return 'denied';
  }

  if (chatType && chatType !== 'private') {
    const cleanBot = (deps.botUsername || '').replace(/^@/, '').trim();
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🔐 Admin panel xavfsizlik sababli faqat bot bilan shaxsiy chatda ishlaydi.',
      ...(cleanBot
        ? {
            reply_markup: {
              inline_keyboard: [
                [{ text: '🔐 Shaxsiy chatda ochish', url: `https://t.me/${cleanBot}?start=admin` }],
              ],
            },
          }
        : {}),
    });
    return 'group_redirect';
  }

  await deps.store.clearAdminSession(userId);
  const isMain = deps.isMainAdmin(userId);
  const roleLabel = isMain ? 'Asosiy administrator' : 'Administrator';

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      '🔐 FILMPLAYX — ADMIN PANEL',
      '',
      `👤 Rol: ${roleLabel}`,
      `🆔 ID: ${userId}`,
      '',
      'Kerakli bo‘limni tanlang:',
    ].join('\n'),
    reply_markup: buildAdminHomeKeyboard(isMain),
  });

  deps.log('info', 'bot_admin_panel_opened', { userId, isMain });
  return 'sent';
}

function buildCategoryPickerKeyboard(
  categories: PublicCategory[],
  selectedIds: string[]
): { inline_keyboard: InlineButton[][] } {
  const rows: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const cat of categories.slice(i, i + 2)) {
      const checked = selectedIds.includes(cat.id);
      row.push({
        text: `${checked ? '✅ ' : ''}${cat.nameUz}`.slice(0, 32),
        callback_data: `adm:mv_cat:${cat.id}`.slice(0, 64),
      });
    }
    rows.push(row);
  }
  rows.push([{ text: '✅ Davom etish', callback_data: 'adm:mv_cat_done' }]);
  rows.push([{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }]);
  return { inline_keyboard: rows };
}

function buildLanguageKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [
      [
        { text: "O'zbekcha", callback_data: 'adm:mv_lg:uz' },
        { text: 'Ruscha', callback_data: 'adm:mv_lg:ru' },
      ],
      [
        { text: 'Inglizcha', callback_data: 'adm:mv_lg:en' },
        { text: 'Turkcha', callback_data: 'adm:mv_lg:tr' },
      ],
      [
        { text: 'Koreyscha', callback_data: 'adm:mv_lg:ko' },
        { text: 'Hindcha', callback_data: 'adm:mv_lg:hi' },
      ],
      [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
    ],
  };
}

function buildQualityKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [
      [
        { text: '4K UHD', callback_data: 'adm:mv_q:4k' },
        { text: 'Full HD 1080p', callback_data: 'adm:mv_q:1080p' },
        { text: 'HD 720p', callback_data: 'adm:mv_q:720p' },
      ],
      [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
    ],
  };
}

function buildMovieChannelPickerKeyboard(
  channels: MovieChannelRecord[]
): { inline_keyboard: InlineButton[][] } {
  const active = [...channels]
    .filter((c) => c.isActive)
    .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
  const rows: InlineButton[][] = active.map((ch) => {
    const icon = ch.isDefault ? '⭐' : ch.channelType === 'private' ? '🔒' : '📢';
    return [
      {
        text: `${icon} ${ch.title}`.slice(0, 56),
        callback_data: `adm:mv_ch:${ch.id}`.slice(0, 64),
      },
    ];
  });
  rows.push([{ text: '⏭ O‘tkazib yuborish (qo‘lda havola)', callback_data: 'adm:mv_ch:skip' }]);
  rows.push([{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }]);
  return { inline_keyboard: rows };
}

function buildMoviePreviewText(
  data: Record<string, unknown>,
  categories: PublicCategory[],
  movieChannels: MovieChannelRecord[]
): string {
  const title = String(data.titleUz || '');
  const desc = String(data.descriptionUz || '');
  const year = Number(data.releaseYear || 0);
  const language = String(data.language || "O'zbekcha");
  const quality = String(data.quality || 'Full HD 1080p');
  const rating = typeof data.editorialRating === 'number' && data.editorialRating > 0 ? data.editorialRating : null;
  const catIds = Array.isArray(data.categoryIds) ? (data.categoryIds as string[]) : [];
  const genres = catIds
    .map((id) => categories.find((c) => c.id === id)?.nameUz)
    .filter(Boolean)
    .join(', ');
  const chDocId = typeof data.movieChannelDocId === 'string' ? data.movieChannelDocId : '';
  const ch = chDocId ? movieChannels.find((c) => c.id === chDocId) : undefined;
  const delivery =
    data.deliveryMode === 'bot_video'
      ? '📤 Botga yuklangan video'
      : `🔗 ${String(data.telegramPostUrl || '')}`;
  const shortDesc = desc.length > 520 ? `${desc.slice(0, 517)}...` : desc;

  return [
    '🎬 FILM PREVIEW',
    '',
    `📌 Nomi: ${title}`,
    `🎭 Janr: ${genres || 'Tanlanmagan'}`,
    `📅 Yil: ${year}`,
    `🗣 Til: ${language}`,
    `⭐ Reyting: ${rating !== null ? `${rating}/10` : 'Kiritilmagan'}`,
    `🎞 Sifat: ${quality}`,
    ch ? `📢 Kanal: ${ch.title} (${movieChannelTypeText(ch.channelType)})` : '',
    `📺 Manba: ${delivery}`,
    '',
    shortDesc,
    '',
    'Barchasi to‘g‘ri bo‘lsa, «✅ Saqlash» tugmasini bosing.',
  ]
    .filter((line) => line !== undefined && line !== '')
    .join('\n');
}

async function promptStep(
  deps: BotAdminDeps,
  chatId: number,
  userId: number,
  session: AdminSessionRecord,
  step: string,
  extraData?: Record<string, unknown>
): Promise<void> {
  const nextData = extraData ? { ...session.data, ...extraData } : session.data;
  await deps.store.setAdminSession(userId, { ...session, step, data: nextData });

  if (step === 'poster') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📸 1/9 qadam — Film posterini (rasm) yuboring yoki HTTPS rasm havolasini kiriting:',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_p' }],
          [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
        ],
      },
    });
    return;
  }
  if (step === 'title') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📝 2/9 qadam — Film nomini kiriting:',
      reply_markup: cancelKeyboard(),
    });
    return;
  }
  if (step === 'description') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📄 3/9 qadam — Film tavsifini (qisqacha mazmuni) kiriting:',
      reply_markup: cancelKeyboard(),
    });
    return;
  }
  if (step === 'genre') {
    const categories = await deps.loadCategories();
    if (categories.length === 0) {
      await promptStep(deps, chatId, userId, { ...session, data: nextData }, 'year');
      return;
    }
    const sel = Array.isArray(nextData.categoryIds) ? (nextData.categoryIds as string[]) : [];
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🎭 4/9 qadam — Film janrini tanlang (bir nechta tanlash mumkin), so‘ng «✅ Davom etish» bosing:',
      reply_markup: buildCategoryPickerKeyboard(categories, sel),
    });
    return;
  }
  if (step === 'year') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📅 5/9 qadam — Film chiqqan yilni kiriting (masalan: 2025):',
      reply_markup: cancelKeyboard(),
    });
    return;
  }
  if (step === 'language') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🗣 6/9 qadam — Film tilini tanlang yoki yozing:',
      reply_markup: buildLanguageKeyboard(),
    });
    return;
  }
  if (step === 'rating') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⭐ 7/9 qadam — Film reytingini kiriting (1 dan 10 gacha, masalan: 8.4) yoki o‘tkazib yuboring:',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_r' }],
          [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
        ],
      },
    });
    return;
  }
  if (step === 'channel') {
    const movieChannels = await deps.loadMovieChannels();
    const active = movieChannels.filter((c) => c.isActive);
    if (active.length === 0) {
      await promptStep(deps, chatId, userId, { ...session, data: nextData }, 'media');
      return;
    }
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📢 8/9 qadam — Film joylashgan kanalni tanlang (⭐ asosiy kanal birinchi):',
      reply_markup: buildMovieChannelPickerKeyboard(movieChannels),
    });
    return;
  }
  if (step === 'media') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '🎥 9/9 qadam — Aynan shu filmning Telegram post havolasini yuboring:',
        '',
        'Ochiq kanal: https://t.me/kanal_nomi/123',
        'Yopiq kanal: https://t.me/c/1234567890/123',
      ].join('\n'),
      reply_markup: cancelKeyboard(),
    });
  }
}

async function finishAddMoviePreview(
  deps: BotAdminDeps,
  chatId: number,
  userId: number,
  data: Record<string, unknown>
): Promise<void> {
  const [categories, movieChannels] = await Promise.all([
    deps.loadCategories(),
    deps.loadMovieChannels(),
  ]);
  const cleanData: Record<string, unknown> = { ...data, returnToPreview: false };
  await deps.store.setAdminSession(userId, {
    flow: 'add_movie',
    step: 'confirm',
    data: cleanData,
    updatedAt: new Date().toISOString(),
  });

  const text = buildMoviePreviewText(cleanData, categories, movieChannels);
  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '✅ Saqlash', callback_data: 'adm:mv_save' },
        { text: '✏️ Tahrirlash', callback_data: 'adm:dr_menu' },
      ],
      [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
    ],
  };

  const telegramPosterFileId = typeof cleanData.telegramPosterFileId === 'string' ? cleanData.telegramPosterFileId : '';
  if (telegramPosterFileId) {
    const r = await deps.telegramCall('sendPhoto', {
      chat_id: chatId,
      photo: telegramPosterFileId,
      caption: text.slice(0, 1020),
      reply_markup: replyMarkup,
    });
    if (r.ok) return;
  }

  await deps.telegramCall('sendMessage', { chat_id: chatId, text, reply_markup: replyMarkup });
}

async function sendMovieList(
  deps: BotAdminDeps,
  chatId: number,
  mode: 'view' | 'edit' | 'delete',
  page: number,
  searchQuery?: string
): Promise<void> {
  const allMovies = await deps.loadAllMovies();
  const q = (searchQuery || '').trim().toLowerCase();
  const movies = q
    ? allMovies.filter(
        (m) =>
          (m.titleUz || '').toLowerCase().includes(q) ||
          (m.titleRu || '').toLowerCase().includes(q) ||
          (m.code || '').toLowerCase().includes(q)
      )
    : allMovies;

  if (movies.length === 0) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: q ? `🔎 «${searchQuery}» bo‘yicha film topilmadi.` : '📚 Katalogda hali filmlar mavjud emas.',
      reply_markup: {
        inline_keyboard: [
          [{ text: '🔎 Qidirish', callback_data: 'adm:mv_srch' }],
          [{ text: '🎬 Kino qo‘shish', callback_data: 'adm:add_mv' }],
          [{ text: '⬅️ Admin panel', callback_data: 'adm:home' }],
        ],
      },
    });
    return;
  }

  const totalPages = Math.max(1, Math.ceil(movies.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = movies.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const prefix = mode === 'edit' ? 'adm:ed_mv:' : mode === 'delete' ? 'adm:dl_mv:' : 'adm:vw_mv:';
  const navPrefix = mode === 'edit' ? 'adm:ed_ls:' : mode === 'delete' ? 'adm:dl_ls:' : 'adm:ls_mv:';
  const heading = q
    ? `🔎 Qidiruv: «${searchQuery}» (${movies.length} ta)`
    : mode === 'edit'
    ? `✏️ Tahrirlash uchun film tanlang (${movies.length} ta):`
    : mode === 'delete'
    ? `🗑 O‘chirish uchun film tanlang (${movies.length} ta):`
    : `📚 Barcha kinolar (${movies.length} ta):`;

  const rows: InlineButton[][] = slice.map((m) => [
    {
      text: `${m.titleUz} (${m.releaseYear})${m.editorialRating ? ` · ⭐${m.editorialRating}` : ''}`.slice(0, 60),
      callback_data: `${prefix}${m.id}`.slice(0, 64),
    },
  ]);

  if (!q) {
    const navRow: InlineButton[] = [];
    if (safePage > 0) navRow.push({ text: '⬅️ Oldingi', callback_data: `${navPrefix}${safePage - 1}` });
    if (safePage < totalPages - 1) navRow.push({ text: 'Keyingi ➡️', callback_data: `${navPrefix}${safePage + 1}` });
    if (navRow.length > 0) rows.push(navRow);
  }
  rows.push([{ text: '🔎 Qidirish', callback_data: 'adm:mv_srch' }]);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: `${heading}\nSahifa: ${safePage + 1}/${totalPages}`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendCategoriesList(deps: BotAdminDeps, chatId: number): Promise<void> {
  const categories = await deps.loadCategories();
  const rows: InlineButton[][] = [];
  for (let i = 0; i < categories.length; i += 2) {
    const row: InlineButton[] = [];
    for (const c of categories.slice(i, i + 2)) {
      row.push({ text: c.nameUz.slice(0, 28), callback_data: `adm:cat_vw:${c.id}`.slice(0, 64) });
    }
    rows.push(row);
  }
  rows.push([{ text: '➕ Kategoriya qo‘shish', callback_data: 'adm:cat_add' }]);
  rows.push([{ text: '✨ 10 ta standart kategoriya', callback_data: 'adm:cat_seed' }]);
  rows.push([{ text: '⬅️ Sozlamalar', callback_data: 'adm:set' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      categories.length === 0
        ? '📂 Hali kategoriyalar yo‘q.\n\n«✨ 10 ta standart kategoriya» tugmasi bilan barcha asosiy janrlarni bir klikda qo‘shishingiz mumkin.'
        : `📂 KATEGORIYALAR (${categories.length} ta)\n\nTahrirlash yoki o‘chirish uchun kategoriyani tanlang:`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMovieChannelsList(deps: BotAdminDeps, chatId: number): Promise<void> {
  const [channels, mandatoryChannels] = await Promise.all([
    deps.loadMovieChannels(),
    deps.loadAllChannels(),
  ]);
  const rows: InlineButton[][] = channels.map((ch) => {
    const badge = ch.isDefault ? '⭐' : ch.isMandatory ? '🔒' : ch.isActive ? (ch.channelType === 'private' ? '🔐' : '📢') : '⏸';
    return [
      {
        text: `${badge} ${ch.title}`.slice(0, 58),
        callback_data: `adm:mch_vw:${ch.id}`.slice(0, 64),
      },
    ];
  });
  rows.push([{ text: '➕ Kanal ulash (aqlli tekshiruv)', callback_data: 'adm:mch_add' }]);
  rows.push([
    {
      text: `🔒 Majburiy obuna kanallari (${mandatoryChannels.filter((c) => c.isEnabled).length}/${mandatoryChannels.length})`,
      callback_data: 'adm:chs',
    },
  ]);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      channels.length === 0
        ? '📢 KANALLAR BOSHQARUVI\n\nHali kino kanallari ulanmagan.\n«➕ Kanal ulash» tugmasini bosing — havola, @username, taklif havolasi yoki -100... ID yuborish kifoya.'
        : `📢 KANALLAR BOSHQARUVI (${channels.length} ta)\n\n⭐ — asosiy kino kanali\n🔒 — majburiy obuna\nBoshqarish uchun kanalni tanlang:`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMovieChannelCard(deps: BotAdminDeps, chatId: number, id: string): Promise<void> {
  const [channels, categories, movies] = await Promise.all([
    deps.loadMovieChannels(),
    deps.loadCategories(),
    deps.loadAllMovies(),
  ]);
  const ch = channels.find((c) => c.id === id);
  if (!ch) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⚠️ Kanal topilmadi.',
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Kanallar', callback_data: 'adm:mchs' }]] },
    });
    return;
  }
  const catName = ch.categoryId
    ? categories.find((c) => c.id === ch.categoryId)?.nameUz || ch.categoryId
    : 'Barcha janrlar';
  const assignedCount = movies.filter(
    (m) => m.movieChannelDocId === ch.id || m.telegramChannelId === ch.channelId
  ).length;

  const lines = [
    `${ch.channelType === 'private' ? '🔒' : '📢'} ${ch.title}${ch.isDefault ? ' ⭐ (Asosiy)' : ''}`,
    '',
    `🆔 ID: ${ch.channelId}`,
    `📂 Turi: ${movieChannelTypeText(ch.channelType)}`,
    `🎭 Kategoriya: ${catName}`,
    `🎬 Biriktirilgan kinolar: ${assignedCount} ta`,
    ch.inviteUrl ? `🔗 Havola: ${ch.inviteUrl}` : '',
    typeof ch.memberCount === 'number' ? `👥 Aʼzolar: ${ch.memberCount}` : '',
    typeof ch.botIsAdmin === 'boolean' ? `🤖 Bot admin: ${ch.botIsAdmin ? 'Ha ✅' : 'Yo‘q ⚠️'}` : '',
    `🔒 Majburiy obuna: ${ch.isMandatory ? 'Ha' : 'Yo‘q'}`,
    `📍 Holat: ${ch.isActive ? '✅ Faol' : '⏸ O‘chirilgan'}`,
    ch.verificationNote ? `\nℹ️ ${ch.verificationNote}` : '',
  ].filter(Boolean);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: lines.join('\n').slice(0, 3900),
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: ch.isDefault ? '⭐ Asosiy kanal' : '⭐ Asosiy qilish',
            callback_data: `adm:mch_def:${ch.id}`.slice(0, 64),
          },
          { text: '🔄 Tekshirish', callback_data: `adm:mch_vr:${ch.id}`.slice(0, 64) },
        ],
        [
          {
            text: ch.isActive ? '⏸ Pauza' : '🟢 Yoqish',
            callback_data: `adm:mch_tg:${ch.id}`.slice(0, 64),
          },
          {
            text: ch.isMandatory ? '🔓 Majburiydan olish' : '🔒 Majburiy qilish',
            callback_data: `adm:mch_md:${ch.id}`.slice(0, 64),
          },
        ],
        [
          { text: '✏️ Tahrirlash', callback_data: `adm:mch_ed:${ch.id}`.slice(0, 64) },
          { text: '🗑 O‘chirish', callback_data: `adm:mch_dl:${ch.id}`.slice(0, 64) },
        ],
        [{ text: '⬅️ Kanallar boshqaruvi', callback_data: 'adm:mchs' }],
      ],
    },
  });
}

async function sendDetectedChannelCard(
  deps: BotAdminDeps,
  chatId: number,
  userId: number,
  inspection: ChannelInspectionResult,
  pendingInviteUrl?: string
): Promise<void> {
  const cleanBot = (deps.botUsername || 'PlayxFilm_bot').replace(/^@/, '');

  if (inspection.isPrivateInviteOnly) {
    await deps.store.setAdminSession(userId, {
      flow: 'connect_channel',
      step: 'await_input',
      data: { pendingInviteUrl: inspection.inviteUrl },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '🔒 YOPIQ KANAL TAKLIF HAVOLASI ANIQLANDI',
        '',
        `🔗 Havola: ${inspection.inviteUrl}`,
        '🤖 Bot holati: Tekshirib bo‘lmadi',
        '',
        inspection.verificationNote,
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [[{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }]],
      },
    });
    return;
  }

  if (!inspection.canConnect) {
    await deps.store.setAdminSession(userId, {
      flow: 'connect_channel',
      step: 'await_input',
      data: { lastInput: inspection.channelId, pendingInviteUrl },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '⚠️ KANALNI TEKSHIRIB BO‘LMADI',
        '',
        `Turi: ${inspection.detectedLabel}`,
        inspection.channelId ? `ID: ${inspection.channelId}` : '',
        `Bot holati: ${inspection.botStatus}`,
        '',
        inspection.verificationNote,
      ]
        .filter(Boolean)
        .join('\n'),
      reply_markup: {
        inline_keyboard: [
          [{ text: '🔄 Qayta tekshirish', callback_data: 'adm:mch_re' }],
          [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
        ],
      },
    });
    return;
  }

  await deps.store.setAdminSession(userId, {
    flow: 'connect_channel',
    step: 'confirm',
    data: {
      pendingInviteUrl,
      lastInput: inspection.channelId,
      detected: inspection,
    },
    updatedAt: new Date().toISOString(),
  });

  const lines = [
    '📢 KANAL ANIQLANDI',
    '',
    `📌 Nomi: ${inspection.title}`,
    `📂 Turi: ${inspection.detectedLabel}`,
    `🆔 ID: ${inspection.channelId}`,
    inspection.username ? `🔗 Username: @${inspection.username}` : '',
    inspection.inviteUrl ? `🌐 Havola: ${inspection.inviteUrl}` : '',
    inspection.memberCount !== undefined ? `👥 Aʼzolar: ${inspection.memberCount}` : '',
    `🤖 Bot holati: ${inspection.botStatus}`,
    '',
    inspection.verificationNote,
    !inspection.botIsAdmin
      ? `\nEslatma: to‘liq ishlashi uchun @${cleanBot} ni kanalga Administrator qilib qo‘shing.`
      : '',
  ].filter(Boolean);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: lines.join('\n').slice(0, 3900),
    reply_markup: {
      inline_keyboard: [
        [
          { text: '✅ Kanalni ulash', callback_data: 'adm:mch_ok' },
          { text: '🔄 Qayta tekshirish', callback_data: 'adm:mch_re' },
        ],
        [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
      ],
    },
  });
}

async function sendChannelsList(deps: BotAdminDeps, chatId: number): Promise<void> {
  const channels = await deps.loadAllChannels();
  const rows: InlineButton[][] = channels.map((ch) => [
    {
      text: `${ch.isEnabled ? '✅' : '⏸'} ${ch.title} (${channelTypeText(ch.channelType)})`.slice(0, 60),
      callback_data: `adm:ch_vw:${ch.id}`.slice(0, 64),
    },
  ]);
  rows.push([{ text: '➕ Majburiy kanal qo‘shish', callback_data: 'adm:ch_add' }]);
  rows.push([{ text: '⬅️ Kanallar boshqaruvi', callback_data: 'adm:mchs' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      channels.length === 0
        ? '🔒 Hali majburiy obuna kanallari qo‘shilmagan.'
        : `🔒 MAJBURIY OBUNA KANALLARI (${channels.length} ta)\n\nBoshqarish uchun kanalni tanlang:`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendChannelCard(deps: BotAdminDeps, chatId: number, channelDocId: string): Promise<void> {
  const channels = await deps.loadAllChannels();
  const ch = channels.find((c) => c.id === channelDocId);
  if (!ch) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⚠️ Kanal topilmadi.',
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Kanallar', callback_data: 'adm:chs' }]] },
    });
    return;
  }

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      `🔒 ${ch.title}`,
      '',
      `🆔 ID: ${ch.channelId}`,
      `🔗 Havola: ${ch.inviteUrl}`,
      `📂 Turi: ${channelTypeText(ch.channelType)}`,
      `📍 Holat: ${ch.isEnabled ? '✅ Faol' : '⏸ O‘chirilgan'}`,
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: ch.isEnabled ? '⏸ Pauza' : '🟢 Yoqish',
            callback_data: `adm:ch_tg:${ch.id}`.slice(0, 64),
          },
          { text: '🔄 Tekshirish', callback_data: `adm:ch_vr:${ch.id}`.slice(0, 64) },
        ],
        [
          { text: '✏️ Tahrirlash', callback_data: `adm:ch_ed:${ch.id}`.slice(0, 64) },
          { text: '🗑 O‘chirish', callback_data: `adm:ch_dl:${ch.id}`.slice(0, 64) },
        ],
        [{ text: '⬅️ Majburiy kanallar', callback_data: 'adm:chs' }],
      ],
    },
  });
}

async function sendStats(deps: BotAdminDeps, chatId: number): Promise<void> {
  const [movies, categories, mandatoryChannels, movieChannels, userStats, admins, extras] =
    await Promise.all([
      deps.loadAllMovies(),
      deps.loadCategories(),
      deps.loadAllChannels(),
      deps.loadMovieChannels(),
      deps.store.getEnhancedUserStats(),
      deps.store.listBotAdmins(),
      deps.getStatsExtras(),
    ]);

  const enabledMandatory = mandatoryChannels.filter((c) => c.isEnabled).length;
  const activeMovieCh = movieChannels.filter((c) => c.isActive).length;
  const totalLinkClicks = movies.reduce((acc, m) => acc + (m.telegramOpensCount || 0), 0);

  const topViewed = [...movies]
    .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
    .filter((m) => (m.viewsCount || 0) > 0)
    .slice(0, 5);
  const topClicked = [...movies]
    .sort((a, b) => (b.telegramOpensCount || 0) - (a.telegramOpensCount || 0))
    .filter((m) => (m.telegramOpensCount || 0) > 0)
    .slice(0, 5);

  const catLines = categories
    .map((c) => {
      const count = movies.filter((m) => m.categoryIds.includes(c.id)).length;
      return count > 0 ? `• ${c.nameUz}: ${count}` : '';
    })
    .filter(Boolean)
    .slice(0, 10);

  const lines = [
    '📊 FILMPLAYX STATISTIKA',
    '',
    `👥 Jami foydalanuvchilar: ${userStats.totalUsers}`,
    `🆕 Bugun qo‘shilgan: ${userStats.newUsersToday}`,
    `🗓 Shu oyda qo‘shilgan: ${userStats.newUsersThisMonth}`,
    `🔥 Bugun faol: ${userStats.activeToday}`,
    '',
    `🎬 Jami filmlar: ${movies.length}`,
    `🔗 Jami havola bosishlar: ${totalLinkClicks}`,
    `📂 Kategoriyalar: ${categories.length}`,
    `📢 Ulangan kanallar: ${activeMovieCh} faol / ${movieChannels.length} jami`,
    `🔒 Majburiy kanallar: ${enabledMandatory} faol / ${mandatoryChannels.length} jami`,
    `⏳ Kutilayotgan zayavkalar: ${extras.pendingJoinRequests}`,
    `👮 Qo‘shimcha adminlar: ${admins.length}`,
  ];

  if (topViewed.length > 0) {
    lines.push('', '👀 Eng mashhur kinolar:');
    topViewed.forEach((m, i) => lines.push(`${i + 1}. ${m.titleUz} (${m.viewsCount || 0})`));
  }
  if (topClicked.length > 0) {
    lines.push('', '🔗 Eng ko‘p ochilgan havolalar:');
    topClicked.forEach((m, i) => lines.push(`${i + 1}. ${m.titleUz} (${m.telegramOpensCount || 0})`));
  }
  if (catLines.length > 0) {
    lines.push('', '📂 Kategoriyalar bo‘yicha:', ...catLines);
  }

  lines.push('', `⚙️ Rejim: ${extras.botMode}`, `💾 Baza: ${extras.storageMode}`);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: lines.join('\n').slice(0, 3900),
    reply_markup: { inline_keyboard: [[{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]] },
  });
}

async function sendUsersOverview(deps: BotAdminDeps, chatId: number): Promise<void> {
  const [stats, recent, admins] = await Promise.all([
    deps.store.getEnhancedUserStats(),
    deps.store.listUsers(10),
    deps.store.listBotAdmins(),
  ]);

  const recentLines = recent.map((u, idx) => {
    const name = [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Foydalanuvchi';
    const handle = u.username ? ` @${u.username}` : '';
    return `${idx + 1}. ${name}${handle} — ${u.telegramId}`;
  });

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      '👥 FOYDALANUVCHILAR',
      '',
      `Jami: ${stats.totalUsers}`,
      `Bugun qo‘shilgan: ${stats.newUsersToday}`,
      `Shu oyda qo‘shilgan: ${stats.newUsersThisMonth}`,
      `Qo‘shimcha adminlar: ${admins.length}`,
      '',
      ...(recentLines.length > 0 ? ['So‘nggi foydalanuvchilar:', ...recentLines] : ['Hali foydalanuvchilar yo‘q.']),
    ]
      .join('\n')
      .slice(0, 3900),
    reply_markup: {
      inline_keyboard: [
        [{ text: '🔎 Foydalanuvchi qidirish', callback_data: 'adm:usr_srch' }],
        [
          { text: '➕ Admin qo‘shish', callback_data: 'adm:ad_add' },
          { text: '➖ Adminni o‘chirish', callback_data: 'adm:ad_dl' },
        ],
        [{ text: '⬅️ Admin panel', callback_data: 'adm:home' }],
      ],
    },
  });
}

async function sendSettingsPanel(deps: BotAdminDeps, chatId: number): Promise<void> {
  const [settings, admins, categories, extras] = await Promise.all([
    deps.getSettings(),
    deps.store.listBotAdmins(),
    deps.loadCategories(),
    deps.getStatsExtras(),
  ]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      '⚙️ FILMPLAYX SOZLAMALAR',
      '',
      `Platforma nomi: ${settings.siteName}`,
      `Bot: @${deps.botUsername || settings.botUsername || '—'}`,
      `Asosiy kanal: ${settings.primaryMovieChannelUrl || 'Kiritilmagan'}`,
      `Kategoriyalar: ${categories.length} ta`,
      `Qo‘shimcha adminlar: ${admins.length} ta`,
      `Rejim: ${extras.botMode}`,
      `Baza: ${extras.storageMode}`,
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: `📂 Kategoriyalar (${categories.length})`, callback_data: 'adm:cats' }],
        [{ text: '✏️ Platforma nomi', callback_data: 'adm:set_name' }],
        [{ text: '🔗 Asosiy kanal havolasi', callback_data: 'adm:set_ch' }],
        [
          { text: '➕ Admin qo‘shish', callback_data: 'adm:ad_add' },
          { text: '➖ Adminni o‘chirish', callback_data: 'adm:ad_dl' },
        ],
        [{ text: '⬅️ Admin panel', callback_data: 'adm:home' }],
      ],
    },
  });
}

export async function handleAdminCallback(
  deps: BotAdminDeps,
  cb: BotAdminCallback
): Promise<{ status: string }> {
  const chatId = cb.message?.chat.id;
  const userId = cb.from.id;
  const data = (cb.data || '').trim();

  await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
  if (!chatId) return { status: 'ignored_no_chat' };

  const allowed = await deps.isAnyAdmin(userId);
  if (!allowed) {
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: ADMIN_DENIED_TEXT });
    return { status: 'admin_denied' };
  }

  const isMain = deps.isMainAdmin(userId);
  const mainOnlyCallbacks = [
    'adm:cats', 'adm:cat_', 'adm:mchs', 'adm:mch_', 'adm:chs', 'adm:ch_',
    'adm:usr', 'adm:ad_', 'adm:bc', 'adm:set',
  ];
  if (!isMain && mainOnlyCallbacks.some((p) => data === p || data.startsWith(p))) {
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
    return { status: 'main_admin_only' };
  }

  if (data === 'adm:home') {
    await sendAdminHome(deps, chatId, userId, 'private');
    return { status: 'admin_home' };
  }
  if (data === 'adm:cancel') {
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '❌ Amal bekor qilindi.',
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { status: 'admin_cancelled' };
  }
  if (data === 'adm:stats') {
    await sendStats(deps, chatId);
    return { status: 'admin_stats' };
  }

  // ---- ADD MOVIE 9-STEP WIZARD ----
  if (data === 'adm:add_mv') {
    const fresh: AdminSessionRecord = {
      flow: 'add_movie',
      step: 'poster',
      data: { categoryIds: [], language: "O'zbekcha", quality: 'Full HD 1080p' },
      updatedAt: new Date().toISOString(),
    };
    await promptStep(deps, chatId, userId, fresh, 'poster');
    return { status: 'wizard_add_movie_started' };
  }

  if (data === 'adm:mv_skip_p' || data === 'adm:mv_skip_poster') {
    const session = await deps.store.getAdminSession(userId);
    if (session?.flow === 'add_movie') {
      const nextData = { ...session.data, posterUrl: '', telegramPosterFileId: '' };
      if (session.data.returnToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, nextData);
      } else {
        await promptStep(deps, chatId, userId, session, 'title', { posterUrl: '', telegramPosterFileId: '' });
      }
    }
    return { status: 'wizard_skip_poster' };
  }

  if (data === 'adm:mv_skip_r') {
    const session = await deps.store.getAdminSession(userId);
    if (session?.flow === 'add_movie') {
      const nextData = { ...session.data, editorialRating: undefined };
      if (session.data.returnToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, nextData);
      } else {
        await promptStep(deps, chatId, userId, session, 'channel', { editorialRating: undefined });
      }
    }
    return { status: 'wizard_skip_rating' };
  }

  if (data.startsWith('adm:mv_cat:')) {
    const catId = data.slice('adm:mv_cat:'.length);
    const session = await deps.store.getAdminSession(userId);
    if (!session || (session.flow !== 'add_movie' && session.flow !== 'edit_movie')) {
      return { status: 'wizard_expired' };
    }
    const existing = Array.isArray(session.data.categoryIds) ? ([...session.data.categoryIds] as string[]) : [];
    const next = existing.includes(catId) ? existing.filter((id) => id !== catId) : [...existing, catId];
    await deps.store.setAdminSession(userId, { ...session, data: { ...session.data, categoryIds: next } });
    const categories = await deps.loadCategories();
    if (cb.message?.message_id) {
      await deps.telegramCall('editMessageReplyMarkup', {
        chat_id: chatId,
        message_id: cb.message.message_id,
        reply_markup: buildCategoryPickerKeyboard(categories, next),
      });
    }
    return { status: 'wizard_cat_toggled' };
  }

  if (data === 'adm:mv_cat_done') {
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };
    if (session.flow === 'edit_movie' && session.step === 'genre') {
      const movieId = String(session.data.movieId || '');
      const catIds = Array.isArray(session.data.categoryIds) ? (session.data.categoryIds as string[]) : [];
      const upd = await deps.updateMovieField(movieId, { categoryIds: catIds });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: upd.ok ? '✅ Film janrlari yangilandi!' : `⚠️ Xatolik: ${upd.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'edit_genre_saved' };
    }
    if (session.flow === 'add_movie') {
      if (session.data.returnToPreview) await finishAddMoviePreview(deps, chatId, userId, session.data);
      else await promptStep(deps, chatId, userId, session, 'year');
    }
    return { status: 'wizard_cat_done' };
  }

  if (data.startsWith('adm:mv_lg:')) {
    const language = LANGUAGE_MAP[data.slice('adm:mv_lg:'.length)] || "O'zbekcha";
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };
    if (session.flow === 'edit_movie' && session.step === 'language') {
      const upd = await deps.updateMovieField(String(session.data.movieId || ''), { language });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: upd.ok ? `✅ Til yangilandi: ${language}` : `⚠️ Xatolik: ${upd.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'edit_language_saved' };
    }
    if (session.flow === 'add_movie') {
      const nextData = { ...session.data, language };
      if (session.data.returnToPreview) await finishAddMoviePreview(deps, chatId, userId, nextData);
      else await promptStep(deps, chatId, userId, session, 'rating', { language });
    }
    return { status: 'wizard_language_selected' };
  }

  if (data.startsWith('adm:mv_q:')) {
    const quality = QUALITY_MAP[data.slice('adm:mv_q:'.length)] || 'Full HD 1080p';
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };
    if (session.flow === 'edit_movie' && session.step === 'quality') {
      const upd = await deps.updateMovieField(String(session.data.movieId || ''), { quality });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: upd.ok ? `✅ Sifat yangilandi: ${quality}` : `⚠️ Xatolik: ${upd.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'edit_quality_saved' };
    }
    if (session.flow === 'add_movie') {
      await finishAddMoviePreview(deps, chatId, userId, { ...session.data, quality });
    }
    return { status: 'wizard_quality_selected' };
  }

  if (data.startsWith('adm:mv_ch:')) {
    const chDocId = data.slice('adm:mv_ch:'.length);
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };
    const selectedId = chDocId === 'skip' ? '' : chDocId;
    if (session.flow === 'edit_movie' && session.step === 'channel') {
      const upd = await deps.updateMovieField(String(session.data.movieId || ''), { movieChannelDocId: selectedId });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: upd.ok ? '✅ Film kanali yangilandi!' : `⚠️ Xatolik: ${upd.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'edit_channel_saved' };
    }
    if (session.flow === 'add_movie') {
      const nextData = { ...session.data, movieChannelDocId: selectedId };
      if (session.data.returnToPreview) await finishAddMoviePreview(deps, chatId, userId, nextData);
      else await promptStep(deps, chatId, userId, session, 'media', { movieChannelDocId: selectedId });
    }
    return { status: 'wizard_movie_channel_selected' };
  }

  if (data === 'adm:dr_menu') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie') return { status: 'wizard_expired' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Qaysi maydonni o‘zgartirasiz?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Nom', callback_data: 'adm:dr_ed:title' },
            { text: 'Tavsif', callback_data: 'adm:dr_ed:description' },
          ],
          [
            { text: 'Janr', callback_data: 'adm:dr_ed:genre' },
            { text: 'Yil', callback_data: 'adm:dr_ed:year' },
          ],
          [
            { text: 'Til', callback_data: 'adm:dr_ed:language' },
            { text: 'Reyting', callback_data: 'adm:dr_ed:rating' },
          ],
          [
            { text: 'Poster', callback_data: 'adm:dr_ed:poster' },
            { text: 'Kanal', callback_data: 'adm:dr_ed:channel' },
          ],
          [
            { text: 'Post havola', callback_data: 'adm:dr_ed:media' },
            { text: '⬅️ Preview', callback_data: 'adm:dr_back' },
          ],
        ],
      },
    });
    return { status: 'draft_edit_menu' };
  }
  if (data === 'adm:dr_back') {
    const session = await deps.store.getAdminSession(userId);
    if (session?.flow === 'add_movie') await finishAddMoviePreview(deps, chatId, userId, session.data);
    return { status: 'draft_preview_returned' };
  }
  if (data.startsWith('adm:dr_ed:')) {
    const step = data.slice('adm:dr_ed:'.length);
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie') return { status: 'wizard_expired' };
    await promptStep(deps, chatId, userId, { ...session, data: { ...session.data, returnToPreview: true } }, step);
    return { status: 'draft_edit_step' };
  }

  if (data === 'adm:mv_save') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie' || session.step !== 'confirm') {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Sessiya tugagan. «🎬 Kino qo‘shish» dan qayta boshlang.',
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'wizard_expired' };
    }
    const d = session.data;
    const saved = await deps.saveMovie({
      titleUz: String(d.titleUz || ''),
      descriptionUz: String(d.descriptionUz || ''),
      releaseYear: Number(d.releaseYear || 2025),
      language: String(d.language || "O'zbekcha"),
      categoryIds: Array.isArray(d.categoryIds) ? (d.categoryIds as string[]) : [],
      quality: String(d.quality || 'Full HD 1080p'),
      editorialRating: typeof d.editorialRating === 'number' ? d.editorialRating : undefined,
      movieChannelDocId: typeof d.movieChannelDocId === 'string' && d.movieChannelDocId ? d.movieChannelDocId : undefined,
      posterUrl: String(d.posterUrl || ''),
      telegramPostUrl: String(d.telegramPostUrl || ''),
      telegramChannelId: String(d.telegramChannelId || ''),
      telegramMessageId: Number(d.telegramMessageId || 1),
      telegramVideoFileId: typeof d.telegramVideoFileId === 'string' && d.telegramVideoFileId ? d.telegramVideoFileId : undefined,
      deliveryMode: d.deliveryMode === 'bot_video' ? 'bot_video' : 'channel_post',
    });
    if (!saved.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Saqlashda xatolik: ${saved.error}`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '✏️ Tahrirlash', callback_data: 'adm:dr_menu' }],
            [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
          ],
        },
      });
      return { status: 'movie_save_failed' };
    }
    await deps.store.clearAdminSession(userId);
    deps.log('info', 'bot_admin_movie_saved', { adminId: userId, movieId: saved.movie.id, code: saved.movie.code });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '✅ Film muvaffaqiyatli saqlandi!',
        '',
        `🎬 ${saved.movie.titleUz} (${saved.movie.releaseYear})`,
        `🔖 Kod: ${saved.movie.code}`,
        '',
        'Endi foydalanuvchilar uni Telegram bot ichida topib, tomosha qilishlari mumkin.',
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [
          [{ text: '🎬 Yana kino qo‘shish', callback_data: 'adm:add_mv' }],
          [{ text: '🔐 Admin panel', callback_data: 'adm:home' }],
        ],
      },
    });
    return { status: 'movie_saved' };
  }

  // ---- MOVIE LIST / SEARCH / VIEW / EDIT / DELETE ----
  if (data === 'adm:mv_srch') {
    await deps.store.setAdminSession(userId, {
      flow: 'search_movie',
      step: 'query',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🔎 Film nomi yoki kodini kiriting (masalan: PX-1001):',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'movie_search_prompt' };
  }
  if (data.startsWith('adm:ls_mv:')) {
    await sendMovieList(deps, chatId, 'view', Number(data.slice('adm:ls_mv:'.length)) || 0);
    return { status: 'movies_listed' };
  }
  if (data.startsWith('adm:ed_ls:')) {
    await sendMovieList(deps, chatId, 'edit', Number(data.slice('adm:ed_ls:'.length)) || 0);
    return { status: 'movies_edit_listed' };
  }
  if (data.startsWith('adm:dl_ls:')) {
    await sendMovieList(deps, chatId, 'delete', Number(data.slice('adm:dl_ls:'.length)) || 0);
    return { status: 'movies_delete_listed' };
  }
  if (data.startsWith('adm:vw_mv:')) {
    const id = data.slice('adm:vw_mv:'.length);
    const [movies, categories] = await Promise.all([deps.loadAllMovies(), deps.loadCategories()]);
    const m = movies.find((x) => x.id === id);
    if (!m) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film topilmadi.' });
      return { status: 'movie_not_found' };
    }
    const genres = m.categoryIds.map((cid) => categories.find((c) => c.id === cid)?.nameUz).filter(Boolean).join(', ');
    const lines = [
      `🎬 ${m.titleUz} (${m.releaseYear})`,
      '',
      `🔖 Kod: ${m.code}`,
      `🎭 Janr: ${genres || '—'}`,
      `🗣 Til: ${m.language}`,
      `⭐ Reyting: ${m.editorialRating ? `${m.editorialRating}/10` : m.averageRating ? `${m.averageRating}/5` : '—'}`,
      `👀 Ko‘rishlar: ${m.viewsCount || 0} | 🔗 Ochishlar: ${m.telegramOpensCount || 0}`,
      m.telegramPostUrl ? `🔗 ${m.telegramPostUrl}` : '',
      '',
      (m.descriptionUz || '').slice(0, 600),
    ].filter(Boolean);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n').slice(0, 3900),
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✏️ Tahrirlash', callback_data: `adm:ed_mv:${m.id}`.slice(0, 64) },
            { text: '🗑 O‘chirish', callback_data: `adm:dl_mv:${m.id}`.slice(0, 64) },
          ],
          [{ text: '⬅️ Barcha kinolar', callback_data: 'adm:ls_mv:0' }],
        ],
      },
    });
    return { status: 'movie_viewed' };
  }
  if (data.startsWith('adm:ed_mv:')) {
    const id = data.slice('adm:ed_mv:'.length);
    const movies = await deps.loadAllMovies();
    const m = movies.find((x) => x.id === id);
    if (!m) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film topilmadi.' });
      return { status: 'movie_not_found' };
    }
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `✏️ «${m.titleUz}» — nimani tahrirlaysiz?`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Nom', callback_data: `adm:ef:${m.id}:t`.slice(0, 64) },
            { text: 'Tavsif', callback_data: `adm:ef:${m.id}:d`.slice(0, 64) },
          ],
          [
            { text: 'Janr', callback_data: `adm:ef:${m.id}:g`.slice(0, 64) },
            { text: 'Yil', callback_data: `adm:ef:${m.id}:y`.slice(0, 64) },
          ],
          [
            { text: 'Til', callback_data: `adm:ef:${m.id}:l`.slice(0, 64) },
            { text: 'Reyting', callback_data: `adm:ef:${m.id}:r`.slice(0, 64) },
          ],
          [
            { text: 'Poster', callback_data: `adm:ef:${m.id}:p`.slice(0, 64) },
            { text: 'Kanal', callback_data: `adm:ef:${m.id}:c`.slice(0, 64) },
          ],
          [
            { text: 'Sifat', callback_data: `adm:ef:${m.id}:q`.slice(0, 64) },
            { text: 'Post havola', callback_data: `adm:ef:${m.id}:m`.slice(0, 64) },
          ],
          [{ text: '⬅️ Orqaga', callback_data: 'adm:ed_ls:0' }],
        ],
      },
    });
    return { status: 'edit_menu_shown' };
  }
  if (data.startsWith('adm:ef:')) {
    const rest = data.slice('adm:ef:'.length);
    const sep = rest.lastIndexOf(':');
    const movieId = rest.slice(0, sep);
    const field = rest.slice(sep + 1);
    const movies = await deps.loadAllMovies();
    const m = movies.find((x) => x.id === movieId);
    if (!m) return { status: 'movie_not_found' };

    if (field === 'g') {
      const categories = await deps.loadCategories();
      await deps.store.setAdminSession(userId, {
        flow: 'edit_movie',
        step: 'genre',
        data: { movieId, categoryIds: m.categoryIds || [] },
        updatedAt: new Date().toISOString(),
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `🎭 «${m.titleUz}» uchun janrlarni tanlang:`,
        reply_markup: buildCategoryPickerKeyboard(categories, m.categoryIds || []),
      });
      return { status: 'edit_genre_prompt' };
    }
    if (field === 'l') {
      await deps.store.setAdminSession(userId, {
        flow: 'edit_movie',
        step: 'language',
        data: { movieId },
        updatedAt: new Date().toISOString(),
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `🗣 «${m.titleUz}» uchun tilni tanlang:`,
        reply_markup: buildLanguageKeyboard(),
      });
      return { status: 'edit_language_prompt' };
    }
    if (field === 'q') {
      await deps.store.setAdminSession(userId, {
        flow: 'edit_movie',
        step: 'quality',
        data: { movieId },
        updatedAt: new Date().toISOString(),
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `🎞 «${m.titleUz}» uchun sifatni tanlang:`,
        reply_markup: buildQualityKeyboard(),
      });
      return { status: 'edit_quality_prompt' };
    }
    if (field === 'c') {
      const movieChannels = await deps.loadMovieChannels();
      await deps.store.setAdminSession(userId, {
        flow: 'edit_movie',
        step: 'channel',
        data: { movieId },
        updatedAt: new Date().toISOString(),
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `📢 «${m.titleUz}» uchun kanalni tanlang:`,
        reply_markup: buildMovieChannelPickerKeyboard(movieChannels),
      });
      return { status: 'edit_channel_prompt' };
    }

    const fieldMap: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: `📝 «${m.titleUz}» uchun yangi nomni yuboring:` },
      d: { step: 'description', prompt: `📄 «${m.titleUz}» uchun yangi tavsifni yuboring:` },
      y: { step: 'year', prompt: `📅 «${m.titleUz}» uchun yangi yilni yuboring:` },
      r: { step: 'rating', prompt: `⭐ «${m.titleUz}» uchun yangi reytingni yuboring (1–10):` },
      p: { step: 'poster', prompt: `📸 «${m.titleUz}» uchun yangi poster rasmini (yoki HTTPS URL) yuboring:` },
      m: { step: 'media', prompt: `🎥 «${m.titleUz}» uchun yangi Telegram post havolasini yuboring:` },
    };
    const cfg = fieldMap[field];
    if (!cfg) return { status: 'unknown_edit_field' };
    await deps.store.setAdminSession(userId, {
      flow: 'edit_movie',
      step: cfg.step,
      data: { movieId },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: cfg.prompt, reply_markup: cancelKeyboard() });
    return { status: 'edit_field_prompt' };
  }

  if (data.startsWith('adm:dl_mv:')) {
    const id = data.slice('adm:dl_mv:'.length);
    const movies = await deps.loadAllMovies();
    const m = movies.find((x) => x.id === id);
    if (!m) return { status: 'movie_not_found' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `🗑 «${m.titleUz}» (${m.releaseYear}) filmini o‘chirishni tasdiqlaysizmi?`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:dl_ok:${m.id}`.slice(0, 64) },
            { text: '❌ Bekor qilish', callback_data: 'adm:dl_ls:0' },
          ],
        ],
      },
    });
    return { status: 'delete_confirm_shown' };
  }
  if (data.startsWith('adm:dl_ok:')) {
    const id = data.slice('adm:dl_ok:'.length);
    const res = await deps.deleteMovie(id);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: res.ok ? '✅ Film o‘chirildi.' : `⚠️ O‘chirib bo‘lmadi: ${res.error}`,
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    deps.log('info', 'bot_admin_movie_deleted', { adminId: userId, movieId: id, ok: res.ok });
    return { status: res.ok ? 'movie_deleted' : 'movie_delete_failed' };
  }

  // ---- CATEGORIES CRUD (via Settings) ----
  if (data === 'adm:cats') {
    await sendCategoriesList(deps, chatId);
    return { status: 'categories_listed' };
  }
  if (data === 'adm:cat_seed') {
    const res = await deps.seedDefaultCategories();
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: res.ok
        ? `✅ 10 ta standart kategoriya tayyor! Qo‘shildi: ${res.added} ta, jami: ${res.total} ta.`
        : `⚠️ Xatolik: ${res.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📂 Kategoriyalar', callback_data: 'adm:cats' }]] },
    });
    return { status: res.ok ? 'categories_seeded' : 'categories_seed_failed' };
  }
  if (data === 'adm:cat_add') {
    await deps.store.setAdminSession(userId, { flow: 'add_category', step: 'name', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '📂 Yangi kategoriya nomini kiriting:', reply_markup: cancelKeyboard() });
    return { status: 'add_category_prompt' };
  }
  if (data.startsWith('adm:cat_vw:')) {
    const cat = (await deps.loadCategories()).find((c) => c.id === data.slice('adm:cat_vw:'.length));
    if (!cat) return { status: 'category_not_found' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `📂 ${cat.nameUz}\n🆔 ${cat.id}`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✏️ Nomini o‘zgartirish', callback_data: `adm:cat_ed:${cat.id}`.slice(0, 64) },
            { text: '🗑 O‘chirish', callback_data: `adm:cat_dl:${cat.id}`.slice(0, 64) },
          ],
          [{ text: '⬅️ Kategoriyalar', callback_data: 'adm:cats' }],
        ],
      },
    });
    return { status: 'category_viewed' };
  }
  if (data.startsWith('adm:cat_ed:')) {
    await deps.store.setAdminSession(userId, {
      flow: 'edit_category',
      step: 'name',
      data: { id: data.slice('adm:cat_ed:'.length) },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '✏️ Yangi kategoriya nomini kiriting:', reply_markup: cancelKeyboard() });
    return { status: 'edit_category_prompt' };
  }
  if (data.startsWith('adm:cat_dl:')) {
    const id = data.slice('adm:cat_dl:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🗑 Ushbu kategoriyani o‘chirishni tasdiqlaysizmi?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:cat_do:${id}`.slice(0, 64) },
            { text: '❌ Bekor qilish', callback_data: 'adm:cats' },
          ],
        ],
      },
    });
    return { status: 'category_delete_confirm' };
  }
  if (data.startsWith('adm:cat_do:')) {
    const res = await deps.deleteCategory(data.slice('adm:cat_do:'.length));
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: res.ok ? '✅ Kategoriya o‘chirildi.' : `⚠️ Xatolik: ${res.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📂 Kategoriyalar', callback_data: 'adm:cats' }]] },
    });
    return { status: res.ok ? 'category_deleted' : 'category_delete_failed' };
  }

  // ---- INTELLIGENT CHANNEL CONNECTION & MANAGEMENT ----
  if (data === 'adm:mchs') {
    await sendMovieChannelsList(deps, chatId);
    return { status: 'movie_channels_listed' };
  }
  if (data === 'adm:mch_add') {
    const cleanBot = (deps.botUsername || 'PlayxFilm_bot').replace(/^@/, '');
    await deps.store.setAdminSession(userId, {
      flow: 'connect_channel',
      step: 'await_input',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '➕ KANAL ULASH',
        '',
        'Quyidagilardan istalgan birini yuboring:',
        '• https://t.me/kanal_nomi (ochiq kanal)',
        '• @kanal_nomi (username)',
        '• https://t.me/+MaxfiyKod (yopiq taklif havolasi)',
        '• -1001234567890 (kanal ID)',
        '',
        `Bot kanalni avtomatik tekshiradi. Yopiq kanallar uchun @${cleanBot} ni Administrator qilib qo‘shing.`,
      ].join('\n'),
      reply_markup: cancelKeyboard(),
    });
    return { status: 'connect_channel_started' };
  }
  if (data === 'adm:mch_re') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'connect_channel') return { status: 'wizard_expired' };
    const lastInput = String(session.data.lastInput || '');
    const pendingInviteUrl = typeof session.data.pendingInviteUrl === 'string' ? session.data.pendingInviteUrl : undefined;
    const parsed = parseChannelInput(lastInput);
    const inspection = await inspectChannelTarget(deps, parsed, pendingInviteUrl);
    await sendDetectedChannelCard(deps, chatId, userId, inspection, pendingInviteUrl);
    return { status: 'connect_channel_rechecked' };
  }
  if (data === 'adm:mch_ok') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'connect_channel' || session.step !== 'confirm') {
      return { status: 'wizard_expired' };
    }
    const det = session.data.detected as ChannelInspectionResult | undefined;
    if (!det || !det.canConnect) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Kanal maʼlumoti topilmadi.' });
      return { status: 'connect_channel_missing' };
    }
    const existingList = await deps.loadMovieChannels();
    const isFirst = existingList.length === 0;
    const normDetKey = det.channelId.trim().toLowerCase();
    const normDetUser = (det.username || '').trim().replace(/^@/, '').toLowerCase();
    const existingMatch = existingList.find((c) => {
      if (c.channelId.trim().toLowerCase() === normDetKey) return true;
      const cu = (c.username || '').trim().replace(/^@/, '').toLowerCase();
      return Boolean(normDetUser && cu && cu === normDetUser);
    });
    const saved = await deps.saveMovieChannel({
      id: existingMatch?.id,
      title: det.title,
      channelId: det.channelId,
      username: det.username,
      inviteUrl: det.inviteUrl,
      channelType: det.channelType,
      isActive: true,
      isDefault: existingMatch?.isDefault ?? isFirst,
      isMandatory: existingMatch?.isMandatory ?? false,
      memberCount: det.memberCount,
      botIsAdmin: det.botIsAdmin,
      detectedStatus: det.botStatus.slice(0, 40),
      verificationNote: det.verificationNote.slice(0, 300),
      lastCheckedAt: new Date().toISOString(),
    });
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: saved.ok
        ? [
            existingMatch ? '✅ Kanal maʼlumotlari yangilandi!' : '✅ Kanal muvaffaqiyatli ulandi!',
            '',
            `${saved.channel.channelType === 'private' ? '🔒' : '📢'} ${saved.channel.title}`,
            `🆔 ${saved.channel.channelId}`,
            `📂 ${movieChannelTypeText(saved.channel.channelType)}`,
            saved.channel.isDefault ? '⭐ Asosiy kanal sifatida belgilandi' : '',
            !saved.channel.botIsAdmin ? '⚠️ Eslatma: Bot hali Administrator emas.' : '🤖 Bot: Administrator ✅',
          ]
            .filter(Boolean)
            .join('\n')
        : `⚠️ Kanalni saqlab bo‘lmadi: ${saved.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📢 Kanallar boshqaruvi', callback_data: 'adm:mchs' }]] },
    });
    return { status: saved.ok ? 'movie_channel_connected' : 'movie_channel_connect_failed' };
  }

  if (data.startsWith('adm:mch_vw:')) {
    await sendMovieChannelCard(deps, chatId, data.slice('adm:mch_vw:'.length));
    return { status: 'movie_channel_viewed' };
  }
  if (data.startsWith('adm:mch_def:')) {
    const id = data.slice('adm:mch_def:'.length);
    const r = await deps.setDefaultMovieChannel(id);
    if (r.ok) await sendMovieChannelCard(deps, chatId, id);
    else await deps.telegramCall('sendMessage', { chat_id: chatId, text: `⚠️ ${r.error}` });
    return { status: r.ok ? 'movie_channel_default_set' : 'movie_channel_default_failed' };
  }
  if (data.startsWith('adm:mch_tg:')) {
    const id = data.slice('adm:mch_tg:'.length);
    const ch = (await deps.loadMovieChannels()).find((c) => c.id === id);
    if (!ch) return { status: 'movie_channel_not_found' };
    const r = await deps.toggleMovieChannel(id, !ch.isActive);
    if (!r.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Holatni yangilab bo‘lmadi: ${r.error}`,
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:mch_vw:${id}`.slice(0, 64) }]] },
      });
      return { status: 'movie_channel_toggle_failed' };
    }
    await sendMovieChannelCard(deps, chatId, id);
    return { status: 'movie_channel_toggled' };
  }
  if (data.startsWith('adm:mch_md:')) {
    const id = data.slice('adm:mch_md:'.length);
    const ch = (await deps.loadMovieChannels()).find((c) => c.id === id);
    if (!ch) return { status: 'movie_channel_not_found' };
    const nextMandatory = !ch.isMandatory;
    const mchSaved = await deps.saveMovieChannel({ ...ch, isMandatory: nextMandatory });
    if (!mchSaved.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Majburiy holatni saqlab bo‘lmadi: ${mchSaved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:mch_vw:${id}`.slice(0, 64) }]] },
      });
      return { status: 'movie_channel_mandatory_failed' };
    }
    if (ch.inviteUrl && deps.isSafeTelegramUrl(ch.inviteUrl)) {
      const mList = await deps.loadAllChannels();
      const linked = mList.find(
        (m) => m.channelId.trim().toLowerCase() === ch.channelId.trim().toLowerCase() || m.id === `sync_${ch.id}`
      );
      if (nextMandatory) {
        const syncRes = await deps.saveChannel({
          id: linked?.id || `sync_${ch.id}`.slice(0, 100),
          title: ch.title,
          channelId: ch.channelId,
          inviteUrl: ch.inviteUrl,
          channelType: ch.channelType === 'private' ? 'private' : 'public',
          isEnabled: true,
        });
        if (!syncRes.ok) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text: `⚠️ Majburiy kanallar ro‘yxatiga sinxronlashda xatolik: ${syncRes.error}`,
          });
        }
      } else if (linked) {
        const tRes = await deps.toggleChannel(linked.id, false);
        if (!tRes.ok) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text: `⚠️ Majburiy kanalni o‘chirishda xatolik: ${tRes.error}`,
          });
        }
      }
    }
    await sendMovieChannelCard(deps, chatId, id);
    return { status: 'movie_channel_mandatory_toggled' };
  }
  if (data.startsWith('adm:mch_vr:')) {
    const id = data.slice('adm:mch_vr:'.length);
    const ch = (await deps.loadMovieChannels()).find((c) => c.id === id);
    if (!ch) return { status: 'movie_channel_not_found' };
    const parsed = parseChannelInput(ch.channelId);
    const inspection = await inspectChannelTarget(deps, parsed, ch.inviteUrl);
    const saved = await deps.saveMovieChannel({
      ...ch,
      title: inspection.title || ch.title,
      botIsAdmin: inspection.botIsAdmin,
      memberCount: inspection.memberCount ?? ch.memberCount,
      detectedStatus: inspection.botStatus.slice(0, 40),
      verificationNote: inspection.verificationNote.slice(0, 300),
      lastCheckedAt: new Date().toISOString(),
    });
    if (!saved.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Tekshiruv natijasini saqlab bo‘lmadi: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:mch_vw:${id}`.slice(0, 64) }]] },
      });
      return { status: 'movie_channel_verify_save_failed' };
    }
    await sendMovieChannelCard(deps, chatId, id);
    return { status: 'movie_channel_verified' };
  }
  if (data.startsWith('adm:mch_ed:')) {
    const id = data.slice('adm:mch_ed:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Qaysi maʼlumotni tahrirlaysiz?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Nomi', callback_data: `adm:mch_ef:${id}:t`.slice(0, 64) },
            { text: 'Havola (invite)', callback_data: `adm:mch_ef:${id}:u`.slice(0, 64) },
          ],
          [
            { text: 'Turi', callback_data: `adm:mch_ef:${id}:k`.slice(0, 64) },
            { text: 'Kanal ID', callback_data: `adm:mch_ef:${id}:c`.slice(0, 64) },
          ],
          [{ text: '⬅️ Orqaga', callback_data: `adm:mch_vw:${id}`.slice(0, 64) }],
        ],
      },
    });
    return { status: 'movie_channel_edit_menu' };
  }
  if (data.startsWith('adm:mch_ty:')) {
    const channelType: 'public' | 'private' = data.slice('adm:mch_ty:'.length) === 'prv' ? 'private' : 'public';
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'edit_movie_channel') return { status: 'wizard_expired' };
    const id = String(session.data.id || '');
    const target = (await deps.loadMovieChannels()).find((c) => c.id === id);
    await deps.store.clearAdminSession(userId);
    if (target) {
      await deps.saveMovieChannel({ ...target, channelType });
      await sendMovieChannelCard(deps, chatId, id);
    }
    return { status: 'movie_channel_type_updated' };
  }
  if (data.startsWith('adm:mch_ef:')) {
    const rest = data.slice('adm:mch_ef:'.length);
    const sep = rest.lastIndexOf(':');
    const id = rest.slice(0, sep);
    const field = rest.slice(sep + 1);
    if (field === 'k') {
      await deps.store.setAdminSession(userId, {
        flow: 'edit_movie_channel',
        step: 'type',
        data: { id },
        updatedAt: new Date().toISOString(),
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📂 Kanal turini tanlang:',
        reply_markup: {
          inline_keyboard: [
            [{ text: '📢 Ochiq kanal', callback_data: 'adm:mch_ty:pub' }],
            [{ text: '🔒 Yopiq kanal', callback_data: 'adm:mch_ty:prv' }],
            [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
          ],
        },
      });
      return { status: 'movie_channel_edit_type' };
    }
    const prompts: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: '📢 Yangi kanal nomini kiriting:' },
      c: { step: 'channelId', prompt: '🆔 Yangi kanal ID (@username yoki -100...) kiriting:' },
      u: { step: 'inviteUrl', prompt: '🔗 Yangi Telegram taklif havolasini kiriting (https://t.me/...):' },
    };
    const p = prompts[field];
    if (!p) return { status: 'unknown_mch_field' };
    await deps.store.setAdminSession(userId, {
      flow: 'edit_movie_channel',
      step: p.step,
      data: { id },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: p.prompt, reply_markup: cancelKeyboard() });
    return { status: 'movie_channel_edit_prompt' };
  }
  if (data.startsWith('adm:mch_dl:')) {
    const id = data.slice('adm:mch_dl:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🗑 Ushbu kanalni ro‘yxatdan o‘chirishni tasdiqlaysizmi?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:mch_do:${id}`.slice(0, 64) },
            { text: '❌ Bekor qilish', callback_data: 'adm:mchs' },
          ],
        ],
      },
    });
    return { status: 'movie_channel_delete_confirm' };
  }
  if (data.startsWith('adm:mch_do:')) {
    const r = await deps.deleteMovieChannel(data.slice('adm:mch_do:'.length));
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: r.ok ? '✅ Kanal o‘chirildi.' : `⚠️ Xatolik: ${r.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📢 Kanallar boshqaruvi', callback_data: 'adm:mchs' }]] },
    });
    return { status: r.ok ? 'movie_channel_deleted' : 'movie_channel_delete_failed' };
  }

  // ---- MANDATORY CHANNELS CRUD ----
  if (data === 'adm:chs') {
    await sendChannelsList(deps, chatId);
    return { status: 'channels_listed' };
  }
  if (data === 'adm:ch_add') {
    await deps.store.setAdminSession(userId, { flow: 'add_channel', step: 'title', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🔒 YANGI MAJBURIY KANAL — 1/4\n\nKanal nomini kiriting:',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'add_channel_started' };
  }
  if (data.startsWith('adm:ch_t:')) {
    const code = data.slice('adm:ch_t:'.length);
    const channelType: MandatoryChannelType =
      code === 'req' ? 'join_request' : code === 'prv' ? 'private' : 'public';
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };

    if (session.flow === 'edit_channel') {
      const target = (await deps.loadAllChannels()).find((c) => c.id === String(session.data.id || ''));
      await deps.store.clearAdminSession(userId);
      if (target) {
        const saved = await deps.saveChannel({ ...target, channelType });
        if (!saved.ok) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text: `⚠️ Kanal turini saqlab bo‘lmadi: ${saved.error}`,
            reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:ch_vw:${target.id}`.slice(0, 64) }]] },
          });
          return { status: 'edit_channel_type_failed' };
        }
        await sendChannelCard(deps, chatId, target.id);
      }
      return { status: 'edit_channel_type_saved' };
    }
    if (session.flow === 'add_channel') {
      const saved = await deps.saveChannel({
        title: String(session.data.title || ''),
        channelId: String(session.data.channelId || ''),
        inviteUrl: String(session.data.inviteUrl || ''),
        channelType,
        isEnabled: true,
      });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: saved.ok
          ? `✅ Majburiy kanal qo‘shildi!\n\n🔒 ${saved.channel.title}\n🆔 ${saved.channel.channelId}\nEslatma: botni kanalga ADMIN qilib qo‘shing.`
          : `⚠️ Saqlanmadi: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔒 Majburiy kanallar', callback_data: 'adm:chs' }]] },
      });
      return { status: saved.ok ? 'channel_added' : 'channel_add_failed' };
    }
    return { status: 'wizard_expired' };
  }
  if (data.startsWith('adm:ch_vw:')) {
    await sendChannelCard(deps, chatId, data.slice('adm:ch_vw:'.length));
    return { status: 'channel_viewed' };
  }
  if (data.startsWith('adm:ch_tg:')) {
    const id = data.slice('adm:ch_tg:'.length);
    const ch = (await deps.loadAllChannels()).find((c) => c.id === id);
    if (!ch) return { status: 'channel_not_found' };
    const r = await deps.toggleChannel(id, !ch.isEnabled);
    if (!r.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Kanal holatini yangilab bo‘lmadi: ${r.error}`,
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:ch_vw:${id}`.slice(0, 64) }]] },
      });
      return { status: 'channel_toggle_failed' };
    }
    await sendChannelCard(deps, chatId, id);
    return { status: 'channel_toggled' };
  }
  if (data.startsWith('adm:ch_vr:')) {
    const id = data.slice('adm:ch_vr:'.length);
    const ch = (await deps.loadAllChannels()).find((c) => c.id === id);
    if (!ch) return { status: 'channel_not_found' };
    const inspection = await inspectChannelTarget(deps, parseChannelInput(ch.channelId), ch.inviteUrl);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        inspection.botIsAdmin ? '✅ BOT ADMIN HUQUQIGA EGA' : '⚠️ TEKSHIRUV NATIJASI',
        '',
        `🔒 ${ch.title}`,
        `🆔 ${ch.channelId}`,
        `🤖 Holat: ${inspection.botStatus}`,
        inspection.memberCount !== undefined ? `👥 Aʼzolar: ${inspection.memberCount}` : '',
        '',
        inspection.verificationNote,
      ]
        .filter(Boolean)
        .join('\n'),
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:ch_vw:${ch.id}`.slice(0, 64) }]] },
    });
    return { status: 'channel_verified' };
  }
  if (data.startsWith('adm:ch_ed:')) {
    const id = data.slice('adm:ch_ed:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Nimani tahrirlaysiz?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Nom', callback_data: `adm:ch_ef:${id}:t`.slice(0, 64) },
            { text: 'Kanal ID', callback_data: `adm:ch_ef:${id}:c`.slice(0, 64) },
          ],
          [
            { text: 'Invite URL', callback_data: `adm:ch_ef:${id}:u`.slice(0, 64) },
            { text: 'Turi', callback_data: `adm:ch_ef:${id}:k`.slice(0, 64) },
          ],
          [{ text: '⬅️ Orqaga', callback_data: `adm:ch_vw:${id}`.slice(0, 64) }],
        ],
      },
    });
    return { status: 'channel_edit_menu' };
  }
  if (data.startsWith('adm:ch_ef:')) {
    const rest = data.slice('adm:ch_ef:'.length);
    const sep = rest.lastIndexOf(':');
    const id = rest.slice(0, sep);
    const field = rest.slice(sep + 1);
    if (field === 'k') {
      await deps.store.setAdminSession(userId, { flow: 'edit_channel', step: 'type', data: { id }, updatedAt: new Date().toISOString() });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📂 Kanal turini tanlang:',
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Ochiq kanal', callback_data: 'adm:ch_t:pub' }],
            [{ text: 'Yopiq (taklif) kanal', callback_data: 'adm:ch_t:prv' }],
            [{ text: 'So‘rov (zayavka) kanal', callback_data: 'adm:ch_t:req' }],
            [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
          ],
        },
      });
      return { status: 'channel_edit_type' };
    }
    const prompts: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: '🔒 Yangi kanal nomini kiriting:' },
      c: { step: 'channelId', prompt: '🆔 Yangi kanal ID (@username yoki -100...) kiriting:' },
      u: { step: 'inviteUrl', prompt: '🔗 Yangi taklif havolasini (https://t.me/...) kiriting:' },
    };
    const p = prompts[field];
    if (!p) return { status: 'unknown_channel_field' };
    await deps.store.setAdminSession(userId, { flow: 'edit_channel', step: p.step, data: { id }, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: p.prompt, reply_markup: cancelKeyboard() });
    return { status: 'channel_edit_prompt' };
  }
  if (data.startsWith('adm:ch_dl:')) {
    const id = data.slice('adm:ch_dl:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🗑 Ushbu majburiy kanalni o‘chirishni tasdiqlaysizmi?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:ch_do:${id}`.slice(0, 64) },
            { text: '❌ Bekor qilish', callback_data: 'adm:chs' },
          ],
        ],
      },
    });
    return { status: 'channel_delete_confirm' };
  }
  if (data.startsWith('adm:ch_do:')) {
    const r = await deps.deleteChannel(data.slice('adm:ch_do:'.length));
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: r.ok ? '✅ Kanal o‘chirildi.' : `⚠️ Xatolik: ${r.error}`,
      reply_markup: { inline_keyboard: [[{ text: '🔒 Majburiy kanallar', callback_data: 'adm:chs' }]] },
    });
    return { status: r.ok ? 'channel_deleted' : 'channel_delete_failed' };
  }

  // ---- USERS & ADMINS ----
  if (data === 'adm:usr') {
    await sendUsersOverview(deps, chatId);
    return { status: 'users_listed' };
  }
  if (data === 'adm:usr_srch') {
    await deps.store.setAdminSession(userId, { flow: 'search_user', step: 'query', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '🔎 Foydalanuvchi ID, @username yoki ismini yozing:', reply_markup: cancelKeyboard() });
    return { status: 'user_search_prompt' };
  }
  if (data === 'adm:ad_add') {
    await deps.store.setAdminSession(userId, { flow: 'add_admin', step: 'id', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '➕ Yangi administrator raqamli Telegram ID sini kiriting:', reply_markup: cancelKeyboard() });
    return { status: 'add_admin_prompt' };
  }
  if (data === 'adm:ad_dl') {
    const admins = await deps.store.listBotAdmins();
    if (admins.length === 0) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '👮 Hozircha qo‘shimcha administratorlar yo‘q.',
        reply_markup: { inline_keyboard: [[{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'no_extra_admins' };
    }
    const rows: InlineButton[][] = admins.map((a) => [
      { text: `➖ O‘chirish: ${a.telegramId}`, callback_data: `adm:ad_rm:${a.telegramId}` },
    ]);
    rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '➖ O‘chirish uchun adminni tanlang:', reply_markup: { inline_keyboard: rows } });
    return { status: 'remove_admin_list' };
  }
  if (data.startsWith('adm:ad_rm:')) {
    const targetId = Number(data.slice('adm:ad_rm:'.length));
    if (!Number.isInteger(targetId) || targetId <= 0) return { status: 'invalid_admin_id' };
    if (deps.isMainAdmin(targetId)) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⛔ Asosiy administratorni o‘chirib bo‘lmaydi.' });
      return { status: 'cannot_remove_main_admin' };
    }
    const removed = await deps.store.removeBotAdmin(targetId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: removed ? `✅ Administrator o‘chirildi: ${targetId}` : '⚠️ Administrator topilmadi.',
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { status: 'admin_removed' };
  }

  // ---- BROADCAST ----
  if (data === 'adm:bc') {
    await deps.store.setAdminSession(userId, { flow: 'broadcast', step: 'content', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📣 REKLAMA YUBORISH\n\nBarcha foydalanuvchilarga yuboriladigan matn yoki rasm (caption bilan) yuboring:',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'broadcast_prompt' };
  }
  if (data === 'adm:bc_send') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'broadcast' || session.step !== 'confirm') {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Reklama sessiyasi tugagan.',
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'broadcast_expired' };
    }
    const users = await deps.store.listUsers(2000);
    const bcText = String(session.data.text || '');
    const bcPhoto = typeof session.data.photoFileId === 'string' ? session.data.photoFileId : '';
    await deps.store.clearAdminSession(userId);

    let sent = 0;
    let failed = 0;
    for (const u of users) {
      let r = bcPhoto
        ? await deps.telegramCall('sendPhoto', { chat_id: u.chatId, photo: bcPhoto, ...(bcText ? { caption: bcText.slice(0, 1020) } : {}) })
        : await deps.telegramCall('sendMessage', { chat_id: u.chatId, text: bcText.slice(0, 4000) });
      if (!r.ok && r.error_code === 429) {
        const retryAfter = Number((r as unknown as { parameters?: { retry_after?: number } }).parameters?.retry_after || 2);
        await sleep(Math.min(10, Math.max(1, retryAfter)) * 1000);
        r = bcPhoto
          ? await deps.telegramCall('sendPhoto', { chat_id: u.chatId, photo: bcPhoto, ...(bcText ? { caption: bcText.slice(0, 1020) } : {}) })
          : await deps.telegramCall('sendMessage', { chat_id: u.chatId, text: bcText.slice(0, 4000) });
      }
      if (r.ok) sent += 1;
      else failed += 1;
      if (users.length > 5) await sleep(40);
    }

    await deps.recordBroadcast({
      text: bcText,
      hasPhoto: Boolean(bcPhoto),
      sentCount: sent,
      failedCount: failed,
      totalCount: users.length,
      createdBy: String(userId),
    });

    deps.log('info', 'bot_admin_broadcast_sent', { by: userId, sent, failed, total: users.length });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `✅ Reklama yuborish yakunlandi!\n\n📨 Yuborildi: ${sent}\n❌ Xatolik: ${failed}`,
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { status: 'broadcast_sent' };
  }

  // ---- SETTINGS ----
  if (data === 'adm:set') {
    await sendSettingsPanel(deps, chatId);
    return { status: 'settings_viewed' };
  }
  if (data === 'adm:set_name') {
    await deps.store.setAdminSession(userId, { flow: 'edit_setting', step: 'siteName', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '✏️ Yangi platforma nomini kiriting:', reply_markup: cancelKeyboard() });
    return { status: 'edit_setting_name' };
  }
  if (data === 'adm:set_ch') {
    await deps.store.setAdminSession(userId, { flow: 'edit_setting', step: 'primaryMovieChannelUrl', data: {}, updatedAt: new Date().toISOString() });
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '🔗 Asosiy kino kanal havolasini kiriting (https://t.me/...):', reply_markup: cancelKeyboard() });
    return { status: 'edit_setting_channel' };
  }

  return { status: 'unknown_admin_callback' };
}

function extractVideoFileId(msg: BotAdminMessage): string {
  if (msg.video?.file_id) return msg.video.file_id;
  if (msg.document?.file_id && (msg.document.mime_type || '').startsWith('video/')) return msg.document.file_id;
  return '';
}

export async function handleAdminWizardMessage(
  deps: BotAdminDeps,
  msg: BotAdminMessage
): Promise<{ handled: boolean; status?: string }> {
  const userId = msg.from?.id;
  if (!userId) return { handled: false };
  const chatId = msg.chat.id;
  if (msg.chat.type && msg.chat.type !== 'private') return { handled: false };

  const session = await deps.store.getAdminSession(userId);
  if (!session) return { handled: false };

  if (!(await deps.isAnyAdmin(userId))) {
    await deps.store.clearAdminSession(userId);
    return { handled: false };
  }

  const text = (msg.text || msg.caption || '').trim();
  if (/^\/cancel\b/i.test(text)) {
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '❌ Amal bekor qilindi.',
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { handled: true, status: 'wizard_cancelled' };
  }

  if (session.flow === 'search_movie') {
    await deps.store.clearAdminSession(userId);
    if (!text) return { handled: true, status: 'search_empty' };
    await sendMovieList(deps, chatId, 'view', 0, text);
    return { handled: true, status: 'movie_searched' };
  }

  if (session.flow === 'search_user') {
    await deps.store.clearAdminSession(userId);
    if (!deps.isMainAdmin(userId)) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    const found = (await deps.store.searchUsers(text)).slice(0, 15);
    const lines =
      found.length > 0
        ? found.map((u, i) => {
            const name = [u.firstName, u.lastName].filter(Boolean).join(' ') || 'Foydalanuvchi';
            return `${i + 1}. ${name}${u.username ? ` @${u.username}` : ''} — ${u.telegramId}`;
          })
        : ['Hech kim topilmadi.'];
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [`🔎 Qidiruv: «${text}» (${found.length} ta)`, '', ...lines].join('\n'),
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Foydalanuvchilar', callback_data: 'adm:usr' }]] },
    });
    return { handled: true, status: 'user_searched' };
  }

  // ---- INTELLIGENT CHANNEL CONNECT ----
  if (session.flow === 'connect_channel' && session.step === 'await_input') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    const pendingInviteUrl =
      typeof session.data.pendingInviteUrl === 'string' ? session.data.pendingInviteUrl : undefined;
    const parsed = parseChannelInput(text);
    const inspection = await inspectChannelTarget(deps, parsed, pendingInviteUrl);
    await sendDetectedChannelCard(deps, chatId, userId, inspection, pendingInviteUrl);
    return { handled: true, status: inspection.canConnect ? 'channel_detected' : inspection.isPrivateInviteOnly ? 'channel_invite_notice' : 'channel_check_failed' };
  }

  // ---- ADD MOVIE 9-STEP WIZARD ----
  if (session.flow === 'add_movie') {
    const backToPreview = Boolean(session.data.returnToPreview);

    if (session.step === 'poster') {
      let posterUrl = '';
      let telegramPosterFileId = '';
      if (Array.isArray(msg.photo) && msg.photo.length > 0) {
        const largest = msg.photo[msg.photo.length - 1];
        telegramPosterFileId = largest.file_id;
        const dl = await deps.downloadTelegramPhoto(largest.file_id);
        if (dl.ok) posterUrl = dl.url;
        else {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text: `⚠️ Rasmni saqlab bo‘lmadi (${dl.error}). Boshqa JPEG/PNG rasm yoki HTTPS havola yuboring.`,
            reply_markup: cancelKeyboard(),
          });
          return { handled: true, status: 'poster_download_failed' };
        }
      } else if (text && deps.isSafeHttpsUrl(text)) {
        posterUrl = text;
      } else {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '📸 Iltimos, film posteri (rasm) yoki HTTPS havola yuboring:',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_p' }],
              [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'invalid_poster' };
      }
      if (backToPreview) await finishAddMoviePreview(deps, chatId, userId, { ...session.data, posterUrl, telegramPosterFileId });
      else await promptStep(deps, chatId, userId, session, 'title', { posterUrl, telegramPosterFileId });
      return { handled: true, status: 'poster_received' };
    }

    if (session.step === 'title') {
      if (!text || text.length > 180) {
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film nomini (1–180 belgi) kiriting:', reply_markup: cancelKeyboard() });
        return { handled: true, status: 'invalid_title' };
      }
      if (backToPreview) await finishAddMoviePreview(deps, chatId, userId, { ...session.data, titleUz: text });
      else await promptStep(deps, chatId, userId, session, 'description', { titleUz: text });
      return { handled: true, status: 'title_received' };
    }

    if (session.step === 'description') {
      if (!text || text.length > 3000) {
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film tavsifini (1–3000 belgi) kiriting:', reply_markup: cancelKeyboard() });
        return { handled: true, status: 'invalid_description' };
      }
      if (backToPreview) await finishAddMoviePreview(deps, chatId, userId, { ...session.data, descriptionUz: text });
      else await promptStep(deps, chatId, userId, session, 'genre', { descriptionUz: text });
      return { handled: true, status: 'description_received' };
    }

    if (session.step === 'year') {
      const year = Number(text);
      if (!Number.isInteger(year) || year < 1900 || year > 2035) {
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ To‘g‘ri yil kiriting (1900–2035):', reply_markup: cancelKeyboard() });
        return { handled: true, status: 'invalid_year' };
      }
      if (backToPreview) await finishAddMoviePreview(deps, chatId, userId, { ...session.data, releaseYear: year });
      else await promptStep(deps, chatId, userId, session, 'language', { releaseYear: year });
      return { handled: true, status: 'year_received' };
    }

    if (session.step === 'language') {
      if (!text || text.length > 40) {
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Tilni tugmadan tanlang yoki yozing:', reply_markup: buildLanguageKeyboard() });
        return { handled: true, status: 'invalid_language' };
      }
      if (backToPreview) await finishAddMoviePreview(deps, chatId, userId, { ...session.data, language: text });
      else await promptStep(deps, chatId, userId, session, 'rating', { language: text });
      return { handled: true, status: 'language_received' };
    }

    if (session.step === 'rating') {
      const r = Number(text.replace(',', '.'));
      if (!Number.isFinite(r) || r < 1 || r > 10) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Reyting 1 dan 10 gacha bo‘lsin (masalan: 8.5) yoki «⏭ O‘tkazib yuborish»:',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_r' }],
              [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'invalid_rating' };
      }
      const rounded = Math.round(r * 10) / 10;
      if (backToPreview) await finishAddMoviePreview(deps, chatId, userId, { ...session.data, editorialRating: rounded });
      else await promptStep(deps, chatId, userId, session, 'channel', { editorialRating: rounded });
      return { handled: true, status: 'rating_received' };
    }

    if (session.step === 'media') {
      const parsedPost = deps.parseTelegramPostUrl(text);
      if (parsedPost) {
        await finishAddMoviePreview(deps, chatId, userId, {
          ...session.data,
          deliveryMode: 'channel_post',
          telegramVideoFileId: '',
          telegramChannelId: parsedPost.channelId,
          telegramMessageId: parsedPost.messageId,
          telegramPostUrl: parsedPost.normalizedUrl,
        });
        return { handled: true, status: 'link_received_preview' };
      }
      const videoFileId = extractVideoFileId(msg);
      if (videoFileId) {
        const cleanBot = (deps.botUsername || 'PlayxFilm_bot').replace(/^@/, '');
        await finishAddMoviePreview(deps, chatId, userId, {
          ...session.data,
          deliveryMode: 'bot_video',
          telegramVideoFileId: videoFileId,
          telegramChannelId: 'bot_upload',
          telegramMessageId: msg.message_id || 1,
          telegramPostUrl: `https://t.me/${cleanBot}`,
        });
        return { handled: true, status: 'video_received_preview' };
      }
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ To‘g‘ri Telegram kanal post havolasini (https://t.me/kanal/123 yoki https://t.me/c/12345/12) yuboring:',
        reply_markup: cancelKeyboard(),
      });
      return { handled: true, status: 'invalid_media' };
    }
  }

  // ---- EDIT MOVIE ----
  if (session.flow === 'edit_movie') {
    const movieId = String(session.data.movieId || '');
    let patch: Parameters<BotAdminDeps['updateMovieField']>[1] | null = null;
    if (session.step === 'title' && text && text.length <= 180) patch = { titleUz: text, titleRu: text };
    else if (session.step === 'description' && text && text.length <= 3000) patch = { descriptionUz: text, descriptionRu: text };
    else if (session.step === 'year') {
      const y = Number(text);
      if (Number.isInteger(y) && y >= 1900 && y <= 2035) patch = { releaseYear: y };
    } else if (session.step === 'language' && text && text.length <= 40) patch = { language: text };
    else if (session.step === 'rating') {
      const r = Number(text.replace(',', '.'));
      if (Number.isFinite(r) && r >= 1 && r <= 10) patch = { editorialRating: Math.round(r * 10) / 10 };
    } else if (session.step === 'poster') {
      if (Array.isArray(msg.photo) && msg.photo.length > 0) {
        const dl = await deps.downloadTelegramPhoto(msg.photo[msg.photo.length - 1].file_id);
        if (dl.ok) patch = { posterUrl: dl.url };
      } else if (text && deps.isSafeHttpsUrl(text)) patch = { posterUrl: text };
    } else if (session.step === 'media') {
      const p = deps.parseTelegramPostUrl(text);
      if (p) {
        patch = {
          deliveryMode: 'channel_post',
          telegramVideoFileId: '',
          telegramChannelId: p.channelId,
          telegramMessageId: p.messageId,
          telegramPostUrl: p.normalizedUrl,
        };
      }
    }

    if (!patch) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Qiymat noto‘g‘ri. Qaytadan kiriting:', reply_markup: cancelKeyboard() });
      return { handled: true, status: 'edit_invalid' };
    }
    const upd = await deps.updateMovieField(movieId, patch);
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: upd.ok ? '✅ Film yangilandi!' : `⚠️ Xatolik: ${upd.error}`,
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { handled: true, status: upd.ok ? 'edit_saved' : 'edit_failed' };
  }

  // ---- CATEGORY ADD/EDIT ----
  if (session.flow === 'add_category' || session.flow === 'edit_category') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (!text || text.length > 60) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Kategoriya nomi 1–60 belgi bo‘lsin:', reply_markup: cancelKeyboard() });
      return { handled: true, status: 'invalid_category_name' };
    }
    const res = await deps.saveCategory({
      id: session.flow === 'edit_category' ? String(session.data.id || '') : undefined,
      nameUz: text,
      nameRu: text,
    });
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: res.ok ? `✅ Kategoriya saqlandi: ${res.category.nameUz}` : `⚠️ Xatolik: ${res.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📂 Kategoriyalar', callback_data: 'adm:cats' }]] },
    });
    return { handled: true, status: res.ok ? 'category_saved' : 'category_save_failed' };
  }

  // ---- EDIT MOVIE CHANNEL ----
  if (session.flow === 'edit_movie_channel') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    const id = String(session.data.id || '');
    const ch = (await deps.loadMovieChannels()).find((c) => c.id === id);
    if (!ch) {
      await deps.store.clearAdminSession(userId);
      return { handled: true, status: 'mch_not_found' };
    }
    const next = { ...ch };
    if (session.step === 'title' && text) next.title = text.slice(0, 120);
    else if (session.step === 'channelId' && text.length >= 2) next.channelId = text.slice(0, 128);
    else if (session.step === 'inviteUrl' && deps.isSafeTelegramUrl(text)) next.inviteUrl = text;
    else {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Noto‘g‘ri qiymat. Qaytadan kiriting:', reply_markup: cancelKeyboard() });
      return { handled: true, status: 'mch_edit_invalid' };
    }
    await deps.saveMovieChannel(next);
    await deps.store.clearAdminSession(userId);
    await sendMovieChannelCard(deps, chatId, id);
    return { handled: true, status: 'mch_edit_saved' };
  }

  // ---- ADD / EDIT MANDATORY CHANNEL ----
  if (session.flow === 'add_channel' || session.flow === 'edit_channel') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (session.flow === 'add_channel') {
      if (session.step === 'title' && text) {
        await deps.store.setAdminSession(userId, { ...session, step: 'channelId', data: { ...session.data, title: text.slice(0, 120) } });
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '🆔 2/4 — Kanal ID (@username yoki -1001234567890) kiriting:', reply_markup: cancelKeyboard() });
        return { handled: true, status: 'ch_title_received' };
      }
      if (session.step === 'channelId' && text.length >= 2) {
        await deps.store.setAdminSession(userId, { ...session, step: 'inviteUrl', data: { ...session.data, channelId: text.slice(0, 128) } });
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '🔗 3/4 — Taklif havolasini (https://t.me/...) kiriting:', reply_markup: cancelKeyboard() });
        return { handled: true, status: 'ch_id_received' };
      }
      if (session.step === 'inviteUrl') {
        if (!deps.isSafeTelegramUrl(text)) {
          await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Havola https://t.me/... ko‘rinishida bo‘lsin:', reply_markup: cancelKeyboard() });
          return { handled: true, status: 'ch_invalid_url' };
        }
        await deps.store.setAdminSession(userId, { ...session, step: 'type', data: { ...session.data, inviteUrl: text } });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '📂 4/4 — Kanal turini tanlang:',
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Ochiq kanal', callback_data: 'adm:ch_t:pub' }],
              [{ text: 'Yopiq (taklif) kanal', callback_data: 'adm:ch_t:prv' }],
              [{ text: 'So‘rov (zayavka) kanal', callback_data: 'adm:ch_t:req' }],
              [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'ch_url_received' };
      }
    }
    if (session.flow === 'edit_channel') {
      const id = String(session.data.id || '');
      const ch = (await deps.loadAllChannels()).find((c) => c.id === id);
      if (!ch) {
        await deps.store.clearAdminSession(userId);
        return { handled: true, status: 'ch_not_found' };
      }
      const next = { ...ch, channelType: (ch.channelType || 'public') as MandatoryChannelType };
      if (session.step === 'title' && text) next.title = text.slice(0, 120);
      else if (session.step === 'channelId' && text.length >= 2) next.channelId = text.slice(0, 128);
      else if (session.step === 'inviteUrl' && deps.isSafeTelegramUrl(text)) next.inviteUrl = text;
      else {
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Noto‘g‘ri qiymat. Qaytadan kiriting:', reply_markup: cancelKeyboard() });
        return { handled: true, status: 'ch_edit_invalid' };
      }
      await deps.saveChannel(next);
      await deps.store.clearAdminSession(userId);
      await sendChannelCard(deps, chatId, id);
      return { handled: true, status: 'ch_edit_saved' };
    }
  }

  // ---- ADD ADMIN ----
  if (session.flow === 'add_admin') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (!/^\d{5,15}$/.test(text)) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Faqat raqamli Telegram ID kiriting:', reply_markup: cancelKeyboard() });
      return { handled: true, status: 'invalid_admin_id' };
    }
    const newId = Number(text);
    await deps.store.addBotAdmin(newId, userId);
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `✅ Yangi administrator qo‘shildi: ${newId}`,
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { handled: true, status: 'admin_added' };
  }

  // ---- SETTINGS ----
  if (session.flow === 'edit_setting') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (session.step === 'siteName' && text && text.length <= 60) {
      const res = await deps.updateSettings({ siteName: text });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: res.ok ? `✅ Platforma nomi yangilandi: ${res.settings.siteName}` : `⚠️ Xatolik: ${res.error}`,
        reply_markup: { inline_keyboard: [[{ text: '⚙️ Sozlamalar', callback_data: 'adm:set' }]] },
      });
      return { handled: true, status: 'setting_name_saved' };
    }
    if (session.step === 'primaryMovieChannelUrl' && deps.isSafeTelegramUrl(text)) {
      const res = await deps.updateSettings({ primaryMovieChannelUrl: text });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: res.ok ? '✅ Asosiy kanal havolasi yangilandi!' : `⚠️ Xatolik: ${res.error}`,
        reply_markup: { inline_keyboard: [[{ text: '⚙️ Sozlamalar', callback_data: 'adm:set' }]] },
      });
      return { handled: true, status: 'setting_channel_saved' };
    }
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Noto‘g‘ri qiymat. Qaytadan kiriting:', reply_markup: cancelKeyboard() });
    return { handled: true, status: 'setting_invalid' };
  }

  // ---- BROADCAST ----
  if (session.flow === 'broadcast' && session.step === 'content') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    const photoFileId = Array.isArray(msg.photo) && msg.photo.length > 0 ? msg.photo[msg.photo.length - 1].file_id : '';
    if (!text && !photoFileId) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Matn yoki rasm yuboring:', reply_markup: cancelKeyboard() });
      return { handled: true, status: 'broadcast_empty' };
    }
    const users = await deps.store.listUsers(2000);
    await deps.store.setAdminSession(userId, {
      flow: 'broadcast',
      step: 'confirm',
      data: { text, photoFileId },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '📣 REKLAMA PREVIEW',
        '',
        `👥 Qabul qiluvchilar: ${users.length} ta`,
        '',
        text ? text.slice(0, 600) : '[Rasm]',
        '',
        'Barcha foydalanuvchilarga yuborilsinmi?',
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Yuborish', callback_data: 'adm:bc_send' },
            { text: '❌ Bekor qilish', callback_data: 'adm:cancel' },
          ],
        ],
      },
    });
    return { handled: true, status: 'broadcast_confirm' };
  }

  return { handled: false };
}
