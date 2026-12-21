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
  memberCount?: number;
  botIsAdmin?: boolean;
  lastCheckedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PromoBannerRecord {
  id: string;
  titleUz: string;
  bodyUz?: string;
  imageUrl?: string;
  buttonLabelUz?: string;
  targetUrl?: string;
  isEnabled: boolean;
  clicksCount?: number;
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
  appUrl: string;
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
  loadPromoBanners: () => Promise<PromoBannerRecord[]>;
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
    inviteUrl?: string;
    channelType: 'public' | 'private';
    categoryId?: string;
    isActive?: boolean;
    memberCount?: number;
    botIsAdmin?: boolean;
    lastCheckedAt?: string;
  }) => Promise<{ ok: true; channel: MovieChannelRecord } | { ok: false; error: string }>;
  toggleMovieChannel: (id: string, isActive: boolean) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteMovieChannel: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  savePromoBanner: (input: {
    id?: string;
    titleUz: string;
    bodyUz?: string;
    imageUrl?: string;
    buttonLabelUz?: string;
    targetUrl?: string;
    isEnabled?: boolean;
  }) => Promise<{ ok: true; banner: PromoBannerRecord } | { ok: false; error: string }>;
  togglePromoBanner: (id: string, isEnabled: boolean) => Promise<{ ok: true } | { ok: false; error: string }>;
  deletePromoBanner: (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;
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
  return t === 'private' ? 'Yopiq' : 'Ochiq';
}

function cancelKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [[{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }]],
  };
}

function buildAdminHomeKeyboard(isMain: boolean): { inline_keyboard: InlineButton[][] } {
  const rows: InlineButton[][] = [
    [{ text: '🎬 Kino qo‘shish', callback_data: 'adm:add_mv' }],
    [
      { text: '📚 Barcha kinolar', callback_data: 'adm:ls_mv:0' },
      { text: '✏️ Kinoni tahrirlash', callback_data: 'adm:ed_ls:0' },
    ],
    [
      { text: '🗑 Kinoni o‘chirish', callback_data: 'adm:dl_ls:0' },
      { text: '📊 Statistika', callback_data: 'adm:stats' },
    ],
  ];

  if (isMain) {
    rows.push([
      { text: '📂 Kategoriyalar', callback_data: 'adm:cats' },
      { text: '📢 Kanallar boshqaruvi', callback_data: 'adm:mchs' },
    ]);
    rows.push([
      { text: '🔒 Maxfiy kanallar', callback_data: 'adm:chs' },
      { text: '👥 Foydalanuvchilar', callback_data: 'adm:usr' },
    ]);
    rows.push([
      { text: '📣 Reklama yuborish', callback_data: 'adm:bc_menu' },
      { text: '⚙️ Sozlamalar', callback_data: 'adm:set' },
    ]);
  }

  return { inline_keyboard: rows };
}

export async function sendAdminHome(
  deps: BotAdminDeps,
  chatId: number,
  userId: number,
  chatType?: string
): Promise<'sent' | 'denied' | 'group_redirect'> {
  const allowed = await deps.isAnyAdmin(userId);
  if (!allowed) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: ADMIN_DENIED_TEXT,
    });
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
  rows.push([{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }]);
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
      [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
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
      [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
    ],
  };
}

function buildMovieChannelPickerKeyboard(
  channels: MovieChannelRecord[]
): { inline_keyboard: InlineButton[][] } {
  const rows: InlineButton[][] = [];
  for (const ch of channels.filter((c) => c.isActive)) {
    const icon = ch.channelType === 'private' ? '🔒' : '📢';
    rows.push([
      {
        text: `${icon} ${ch.title}`.slice(0, 56),
        callback_data: `adm:mv_ch:${ch.id}`.slice(0, 64),
      },
    ]);
  }
  rows.push([{ text: '⏭ O‘tkazib yuborish (qo‘lda havola)', callback_data: 'adm:mv_ch:skip' }]);
  rows.push([{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }]);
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
    'Barchasi to‘g‘ri bo‘lsa, «✅ SAQLASH» tugmasini bosing.',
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
  await deps.store.setAdminSession(userId, {
    ...session,
    step,
    data: nextData,
  });

  if (step === 'poster') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📸 1/9 qadam — Film posterini (rasm) yuboring yoki HTTPS rasm havolasini kiriting:',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_p' }],
          [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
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
          [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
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
      text: '📢 8/9 qadam — Film joylashgan kanalni tanlang (ochiq yoki yopiq):',
      reply_markup: buildMovieChannelPickerKeyboard(movieChannels),
    });
    return;
  }
  if (step === 'media') {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '🎥 9/9 qadam — Aynan shu filmning Telegram post havolasini yuboring (ochiq yoki yopiq kanal):',
        '',
        'Ochiq: https://t.me/kanal_nomi/123',
        'Yopiq: https://t.me/c/1234567890/123',
        '',
        'Yoki film videosini to‘g‘ridan-to‘g‘ri botga yuklang.',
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
        { text: '✅ SAQLASH', callback_data: 'adm:mv_save' },
        { text: '✏️ TAHRIRLASH', callback_data: 'adm:dr_menu' },
      ],
      [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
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

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: replyMarkup,
  });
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
      text: q
        ? `🔎 «${searchQuery}» bo‘yicha film topilmadi.`
        : '📚 Katalogda hali filmlar mavjud emas.',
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
      row.push({
        text: c.nameUz.slice(0, 28),
        callback_data: `adm:cat_vw:${c.id}`.slice(0, 64),
      });
    }
    rows.push(row);
  }
  rows.push([{ text: '➕ Kategoriya qo‘shish', callback_data: 'adm:cat_add' }]);
  rows.push([{ text: '✨ 10 ta standart kategoriya qo‘shish', callback_data: 'adm:cat_seed' }]);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      categories.length === 0
        ? '📂 Hali kategoriyalar yo‘q.\n\n«✨ 10 ta standart kategoriya qo‘shish» tugmasi bilan barcha asosiy janrlarni bir klikda qo‘shishingiz mumkin.'
        : `📂 KATEGORIYALAR (${categories.length} ta)\n\nTahrirlash yoki o‘chirish uchun kategoriyani tanlang:`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMovieChannelsList(deps: BotAdminDeps, chatId: number): Promise<void> {
  const channels = await deps.loadMovieChannels();
  const rows: InlineButton[][] = channels.map((ch) => [
    {
      text: `${ch.isActive ? (ch.channelType === 'private' ? '🔒' : '📢') : '⏸'} ${ch.title}`.slice(0, 58),
      callback_data: `adm:mch_vw:${ch.id}`.slice(0, 64),
    },
  ]);
  rows.push([{ text: '➕ Kino kanali qo‘shish', callback_data: 'adm:mch_add' }]);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      channels.length === 0
        ? '📢 Hali kino kanallari qo‘shilmagan.\n\nOchiq yoki yopiq Telegram kino kanallarini qo‘shing — film qo‘shishda ularni tanlab bog‘laysiz.'
        : `📢 KINO KANALLARI BOSHQARUVI (${channels.length} ta)\n\nBoshqarish uchun kanalni tanlang:`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendMovieChannelCard(deps: BotAdminDeps, chatId: number, id: string): Promise<void> {
  const [channels, categories] = await Promise.all([
    deps.loadMovieChannels(),
    deps.loadCategories(),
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

  const lines = [
    `${ch.channelType === 'private' ? '🔒' : '📢'} ${ch.title}`,
    '',
    `🆔 ID: ${ch.channelId}`,
    `📂 Turi: ${movieChannelTypeText(ch.channelType)}`,
    `🎭 Kategoriya: ${catName}`,
    ch.inviteUrl ? `🔗 Havola: ${ch.inviteUrl}` : '',
    typeof ch.memberCount === 'number' ? `👥 Aʼzolar: ${ch.memberCount}` : '',
    typeof ch.botIsAdmin === 'boolean' ? `🤖 Bot admin: ${ch.botIsAdmin ? 'Ha' : 'Yo‘q'}` : '',
    `📍 Holat: ${ch.isActive ? '✅ Faol' : '⏸ O‘chirilgan'}`,
  ].filter(Boolean);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: lines.join('\n'),
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: ch.isActive ? '⏸ O‘chirish' : '🟢 Yoqish',
            callback_data: `adm:mch_tg:${ch.id}`.slice(0, 64),
          },
          { text: '🧪 Tekshirish', callback_data: `adm:mch_vr:${ch.id}`.slice(0, 64) },
        ],
        [
          { text: '✏️ Tahrirlash', callback_data: `adm:mch_ed:${ch.id}`.slice(0, 64) },
          { text: '🗑 O‘chirish', callback_data: `adm:mch_dl:${ch.id}`.slice(0, 64) },
        ],
        [{ text: '⬅️ Kino kanallari', callback_data: 'adm:mchs' }],
      ],
    },
  });
}

async function sendChannelsList(deps: BotAdminDeps, chatId: number): Promise<void> {
  const channels = await deps.loadAllChannels();
  const rows: InlineButton[][] = [];

  for (const ch of channels) {
    const icon = ch.isEnabled ? '✅' : '⏸';
    rows.push([
      {
        text: `${icon} ${ch.title} (${channelTypeText(ch.channelType)})`.slice(0, 60),
        callback_data: `adm:ch_vw:${ch.id}`.slice(0, 64),
      },
    ]);
  }
  rows.push([{ text: '➕ Majburiy kanal qo‘shish', callback_data: 'adm:ch_add' }]);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  const text =
    channels.length === 0
      ? '🔒 Hali maxfiy / majburiy obuna kanallari qo‘shilmagan.\n\n«➕ Majburiy kanal qo‘shish» tugmasi orqali kanal qo‘shing.'
      : `🔒 MAXFIY VA MAJBURIY KANALLAR (${channels.length} ta)\n\nBoshqarish uchun kanalni tanlang:`;

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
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

  const text = [
    `🔒 ${ch.title}`,
    '',
    `🆔 ID: ${ch.channelId}`,
    `🔗 Havola: ${ch.inviteUrl}`,
    `📂 Turi: ${channelTypeText(ch.channelType)}`,
    `📍 Holat: ${ch.isEnabled ? '✅ Faol' : '⏸ O‘chirilgan'}`,
  ].join('\n');

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: ch.isEnabled ? '⏸ O‘chirish (pause)' : '🟢 Yoqish (enable)',
            callback_data: `adm:ch_tg:${ch.id}`.slice(0, 64),
          },
          { text: '🧪 Tekshirish', callback_data: `adm:ch_vr:${ch.id}`.slice(0, 64) },
        ],
        [
          { text: '✏️ Tahrirlash', callback_data: `adm:ch_ed:${ch.id}`.slice(0, 64) },
          { text: '🗑 O‘chirish', callback_data: `adm:ch_dl:${ch.id}`.slice(0, 64) },
        ],
        [{ text: '⬅️ Kanallar ro‘yxati', callback_data: 'adm:chs' }],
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

  const topViewed = [...movies]
    .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
    .filter((m) => (m.viewsCount || 0) > 0)
    .slice(0, 3);
  const topClicked = [...movies]
    .sort((a, b) => (b.telegramOpensCount || 0) - (a.telegramOpensCount || 0))
    .filter((m) => (m.telegramOpensCount || 0) > 0)
    .slice(0, 3);

  const catLines = categories
    .map((c) => {
      const count = movies.filter((m) => m.categoryIds.includes(c.id)).length;
      return count > 0 ? `• ${c.nameUz}: ${count}` : '';
    })
    .filter(Boolean)
    .slice(0, 8);

  const lines = [
    '📊 FILMPLAYX STATISTIKA',
    '',
    `👥 Jami foydalanuvchilar: ${userStats.totalUsers}`,
    `🆕 Bugun qo‘shilgan: ${userStats.newUsersToday}`,
    `🗓 Shu oyda qo‘shilgan: ${userStats.newUsersThisMonth}`,
    `🔥 Bugun faol: ${userStats.activeToday}`,
    `✅ Tasdiqlangan obunachilar: ${userStats.verifiedSubscribers}`,
    '',
    `🎬 Jami filmlar: ${movies.length}`,
    `📂 Kategoriyalar: ${categories.length}`,
    `📢 Kino kanallari: ${activeMovieCh} faol / ${movieChannels.length} jami`,
    `🔒 Majburiy kanallar: ${enabledMandatory} faol / ${mandatoryChannels.length} jami`,
    `⏳ Kutilayotgan zayavkalar: ${extras.pendingJoinRequests}`,
    `👮 Qo‘shimcha adminlar: ${admins.length}`,
  ];

  if (topViewed.length > 0) {
    lines.push('', '👀 Eng ko‘p ko‘rilganlar:');
    topViewed.forEach((m, i) => lines.push(`${i + 1}. ${m.titleUz} (${m.viewsCount || 0})`));
  }
  if (topClicked.length > 0) {
    lines.push('', '🔗 Eng ko‘p bosilgan havolalar:');
    topClicked.forEach((m, i) => lines.push(`${i + 1}. ${m.titleUz} (${m.telegramOpensCount || 0})`));
  }
  if (catLines.length > 0) {
    lines.push('', '📂 Kategoriyalar bo‘yicha:', ...catLines);
  }

  lines.push('', `⚙️ Rejim: ${extras.botMode}`, `💾 Baza: ${extras.storageMode}`);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: lines.join('\n').slice(0, 3900),
    reply_markup: {
      inline_keyboard: [[{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]],
    },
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
    ].join('\n').slice(0, 3900),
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

async function sendBroadcastMenu(deps: BotAdminDeps, chatId: number): Promise<void> {
  const banners = await deps.loadPromoBanners();
  const enabled = banners.filter((b) => b.isEnabled).length;
  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      '📣 REKLAMA VA EʼLONLAR',
      '',
      '1) Bot orqali barcha foydalanuvchilarga eʼlon yuborish.',
      `2) Mini App reklama bannerlari: ${enabled} faol / ${banners.length} jami.`,
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: '📨 Bot orqali reklama yuborish', callback_data: 'adm:bc' }],
        [{ text: '🖼 Mini App bannerlari', callback_data: 'adm:bns' }],
        [{ text: '⬅️ Admin panel', callback_data: 'adm:home' }],
      ],
    },
  });
}

async function sendBannersList(deps: BotAdminDeps, chatId: number): Promise<void> {
  const banners = await deps.loadPromoBanners();
  const rows: InlineButton[][] = banners.map((b) => [
    {
      text: `${b.isEnabled ? '✅' : '⏸'} ${b.titleUz}`.slice(0, 56),
      callback_data: `adm:bn_vw:${b.id}`.slice(0, 64),
    },
  ]);
  rows.push([{ text: '➕ Banner qo‘shish', callback_data: 'adm:bn_add' }]);
  rows.push([{ text: '⬅️ Reklama menyusi', callback_data: 'adm:bc_menu' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      banners.length === 0
        ? '🖼 Hali Mini App reklama bannerlari yo‘q.'
        : `🖼 MINI APP BANNERLARI (${banners.length} ta)`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendSettingsPanel(deps: BotAdminDeps, chatId: number): Promise<void> {
  const [settings, admins, extras] = await Promise.all([
    deps.getSettings(),
    deps.store.listBotAdmins(),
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
      `Rejim: ${extras.botMode}`,
      `Baza: ${extras.storageMode}`,
      `Qo‘shimcha adminlar: ${admins.length}`,
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [{ text: '✏️ Platforma nomini o‘zgartirish', callback_data: 'adm:set_name' }],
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
    'adm:cats',
    'adm:cat_',
    'adm:mchs',
    'adm:mch_',
    'adm:chs',
    'adm:ch_',
    'adm:usr',
    'adm:ad_',
    'adm:bc',
    'adm:bn',
    'adm:set',
  ];
  if (!isMain && mainOnlyCallbacks.some((p) => data === p || data.startsWith(p))) {
    await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
    return { status: 'main_admin_only' };
  }

  // Home / cancel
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
        await promptStep(deps, chatId, userId, session, 'title', {
          posterUrl: '',
          telegramPosterFileId: '',
        });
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
    const existing = Array.isArray(session.data.categoryIds)
      ? ([...session.data.categoryIds] as string[])
      : [];
    const next = existing.includes(catId)
      ? existing.filter((id) => id !== catId)
      : [...existing, catId];
    await deps.store.setAdminSession(userId, {
      ...session,
      data: { ...session.data, categoryIds: next },
    });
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
      if (session.data.returnToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, session.data);
      } else {
        await promptStep(deps, chatId, userId, session, 'year');
      }
    }
    return { status: 'wizard_cat_done' };
  }

  if (data.startsWith('adm:mv_lg:')) {
    const code = data.slice('adm:mv_lg:'.length);
    const language = LANGUAGE_MAP[code] || "O'zbekcha";
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };

    if (session.flow === 'edit_movie' && session.step === 'language') {
      const movieId = String(session.data.movieId || '');
      const upd = await deps.updateMovieField(movieId, { language });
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
      if (session.data.returnToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, nextData);
      } else {
        await promptStep(deps, chatId, userId, session, 'rating', { language });
      }
    }
    return { status: 'wizard_language_selected' };
  }

  if (data.startsWith('adm:mv_q:')) {
    const code = data.slice('adm:mv_q:'.length);
    const quality = QUALITY_MAP[code] || 'Full HD 1080p';
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };

    if (session.flow === 'edit_movie' && session.step === 'quality') {
      const movieId = String(session.data.movieId || '');
      const upd = await deps.updateMovieField(movieId, { quality });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: upd.ok ? `✅ Sifat yangilandi: ${quality}` : `⚠️ Xatolik: ${upd.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'edit_quality_saved' };
    }

    if (session.flow === 'add_movie') {
      const nextData = { ...session.data, quality };
      await finishAddMoviePreview(deps, chatId, userId, nextData);
    }
    return { status: 'wizard_quality_selected' };
  }

  if (data.startsWith('adm:mv_ch:')) {
    const chDocId = data.slice('adm:mv_ch:'.length);
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };

    const selectedId = chDocId === 'skip' ? '' : chDocId;

    if (session.flow === 'edit_movie' && session.step === 'channel') {
      const movieId = String(session.data.movieId || '');
      const upd = await deps.updateMovieField(movieId, { movieChannelDocId: selectedId });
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
      if (session.data.returnToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, nextData);
      } else {
        await promptStep(deps, chatId, userId, session, 'media', { movieChannelDocId: selectedId });
      }
    }
    return { status: 'wizard_movie_channel_selected' };
  }

  // Draft inline edit menu from preview screen
  if (data === 'adm:dr_menu') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie') return { status: 'wizard_expired' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Qaysi maʼlumotni o‘zgartirasiz?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '📸 Poster', callback_data: 'adm:dr_ed:p' },
            { text: '📝 Nom', callback_data: 'adm:dr_ed:t' },
          ],
          [
            { text: '📄 Tavsif', callback_data: 'adm:dr_ed:d' },
            { text: '🎭 Janr', callback_data: 'adm:dr_ed:g' },
          ],
          [
            { text: '📅 Yil', callback_data: 'adm:dr_ed:y' },
            { text: '🗣 Til', callback_data: 'adm:dr_ed:l' },
          ],
          [
            { text: '⭐ Reyting', callback_data: 'adm:dr_ed:r' },
            { text: '📢 Kanal', callback_data: 'adm:dr_ed:c' },
          ],
          [{ text: '🔗 Post havola / video', callback_data: 'adm:dr_ed:m' }],
          [{ text: '⬅️ Preview ga qaytish', callback_data: 'adm:dr_back' }],
        ],
      },
    });
    return { status: 'draft_edit_menu' };
  }

  if (data === 'adm:dr_back') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie') return { status: 'wizard_expired' };
    await finishAddMoviePreview(deps, chatId, userId, session.data);
    return { status: 'draft_back_to_preview' };
  }

  if (data.startsWith('adm:dr_ed:')) {
    const field = data.slice('adm:dr_ed:'.length);
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie') return { status: 'wizard_expired' };
    const map: Record<string, string> = {
      p: 'poster',
      t: 'title',
      d: 'description',
      g: 'genre',
      y: 'year',
      l: 'language',
      r: 'rating',
      c: 'channel',
      m: 'media',
    };
    const step = map[field];
    if (!step) return { status: 'unknown_draft_field' };
    await promptStep(deps, chatId, userId, session, step, { returnToPreview: true });
    return { status: 'draft_field_prompt' };
  }

  if (data === 'adm:mv_save') {
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie' || session.step !== 'confirm') {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Vaqt tugadi. Film qo‘shishni qaytadan boshlang.',
        reply_markup: { inline_keyboard: [[{ text: '🎬 Kino qo‘shish', callback_data: 'adm:add_mv' }]] },
      });
      return { status: 'wizard_expired' };
    }

    const d = session.data;
    const saved = await deps.saveMovie({
      titleUz: String(d.titleUz || ''),
      descriptionUz: String(d.descriptionUz || ''),
      releaseYear: Number(d.releaseYear || new Date().getFullYear()),
      language: String(d.language || "O'zbekcha"),
      categoryIds: Array.isArray(d.categoryIds) ? (d.categoryIds as string[]) : [],
      quality: String(d.quality || 'Full HD 1080p'),
      editorialRating:
        typeof d.editorialRating === 'number' && d.editorialRating >= 1 && d.editorialRating <= 10
          ? d.editorialRating
          : undefined,
      movieChannelDocId:
        typeof d.movieChannelDocId === 'string' && d.movieChannelDocId ? d.movieChannelDocId : undefined,
      posterUrl: String(d.posterUrl || ''),
      telegramPostUrl: String(d.telegramPostUrl || ''),
      telegramChannelId: String(d.telegramChannelId || ''),
      telegramMessageId: Number(d.telegramMessageId || 1),
      telegramVideoFileId: typeof d.telegramVideoFileId === 'string' ? d.telegramVideoFileId : undefined,
      deliveryMode: d.deliveryMode === 'bot_video' ? 'bot_video' : 'channel_post',
    });

    if (!saved.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Film saqlanmadi: ${saved.error}`,
        reply_markup: {
          inline_keyboard: [
            [{ text: '✏️ TAHRIRLASH', callback_data: 'adm:dr_menu' }],
            [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
          ],
        },
      });
      return { status: 'movie_save_failed' };
    }

    await deps.store.clearAdminSession(userId);
    deps.log('info', 'bot_admin_movie_saved', {
      adminId: userId,
      movieId: saved.movie.id,
      mode: saved.movie.deliveryMode,
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '✅ FILM MUVAFFAQIYATLI SAQLANDI!',
        '',
        `🎬 ${saved.movie.titleUz}`,
        `🏷 Kod: ${saved.movie.code}`,
        `📅 Yil: ${saved.movie.releaseYear}`,
        `🗣 Til: ${saved.movie.language}`,
        '',
        'Film Mini App katalogida avtomatik ko‘rinadi.',
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [
          [{ text: '➕ Yana kino qo‘shish', callback_data: 'adm:add_mv' }],
          [{ text: '🔐 Admin panel', callback_data: 'adm:home' }],
        ],
      },
    });
    return { status: 'movie_saved' };
  }

  // ---- SEARCH / LIST / VIEW / EDIT / DELETE MOVIES ----
  if (data === 'adm:mv_srch') {
    await deps.store.setAdminSession(userId, {
      flow: 'search_movie',
      step: 'query',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🔎 Film nomi yoki kodini yozing:',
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
    return { status: 'edit_movies_listed' };
  }
  if (data.startsWith('adm:dl_ls:')) {
    await sendMovieList(deps, chatId, 'delete', Number(data.slice('adm:dl_ls:'.length)) || 0);
    return { status: 'delete_movies_listed' };
  }

  if (data.startsWith('adm:vw_mv:')) {
    const id = data.slice('adm:vw_mv:'.length);
    const movies = await deps.loadAllMovies();
    const m = movies.find((x) => x.id === id);
    if (!m) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film topilmadi.' });
      return { status: 'movie_not_found' };
    }
    const text = [
      `🎬 ${m.titleUz}`,
      '',
      `🏷 Kod: ${m.code}`,
      `📅 Yil: ${m.releaseYear}`,
      `🗣 Til: ${m.language || "O'zbekcha"}`,
      m.editorialRating ? `⭐ Reyting: ${m.editorialRating}/10` : '',
      `🎞 Sifat: ${m.quality || '—'}`,
      `👀 Ko‘rishlar: ${m.viewsCount || 0} · 🔗 Ochishlar: ${m.telegramOpensCount || 0}`,
      `📺 Manba: ${m.deliveryMode === 'bot_video' || m.telegramVideoFileId ? 'Bot video' : m.telegramPostUrl}`,
      '',
      (m.descriptionUz || '').slice(0, 500),
    ]
      .filter(Boolean)
      .join('\n');
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text,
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
      text: `✏️ «${m.titleUz}» — qaysi maʼlumotni tahrirlaysiz?`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '📝 Nom', callback_data: `adm:ed_f:${m.id}:t`.slice(0, 64) },
            { text: '📄 Tavsif', callback_data: `adm:ed_f:${m.id}:d`.slice(0, 64) },
          ],
          [
            { text: '📅 Yil', callback_data: `adm:ed_f:${m.id}:y`.slice(0, 64) },
            { text: '🎭 Janr', callback_data: `adm:ed_f:${m.id}:g`.slice(0, 64) },
          ],
          [
            { text: '🗣 Til', callback_data: `adm:ed_f:${m.id}:l`.slice(0, 64) },
            { text: '⭐ Reyting', callback_data: `adm:ed_f:${m.id}:r`.slice(0, 64) },
          ],
          [
            { text: '🎞 Sifat', callback_data: `adm:ed_f:${m.id}:q`.slice(0, 64) },
            { text: '📸 Poster', callback_data: `adm:ed_f:${m.id}:p`.slice(0, 64) },
          ],
          [
            { text: '📢 Kanal', callback_data: `adm:ed_f:${m.id}:c`.slice(0, 64) },
            { text: '🔗 Havola/Video', callback_data: `adm:ed_f:${m.id}:m`.slice(0, 64) },
          ],
          [{ text: '⬅️ Orqaga', callback_data: 'adm:ed_ls:0' }],
        ],
      },
    });
    return { status: 'edit_field_menu' };
  }

  if (data.startsWith('adm:ed_f:')) {
    const rest = data.slice('adm:ed_f:'.length);
    const sepIdx = rest.lastIndexOf(':');
    const movieId = rest.slice(0, sepIdx);
    const field = rest.slice(sepIdx + 1);
    const movies = await deps.loadAllMovies();
    const m = movies.find((x) => x.id === movieId);
    if (!m) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film topilmadi.' });
      return { status: 'movie_not_found' };
    }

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
        text: `🗣 «${m.titleUz}» uchun yangi tilni tanlang yoki yozing:`,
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
        text: `🎞 «${m.titleUz}» uchun yangi sifatni tanlang yoki yozing:`,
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
        text: `📢 «${m.titleUz}» uchun film kanalini tanlang:`,
        reply_markup: buildMovieChannelPickerKeyboard(movieChannels),
      });
      return { status: 'edit_channel_prompt' };
    }

    const fieldMap: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: `📝 «${m.titleUz}» uchun yangi nomni yuboring:` },
      d: { step: 'description', prompt: `📄 «${m.titleUz}» uchun yangi tavsifni yuboring:` },
      y: { step: 'year', prompt: `📅 «${m.titleUz}» uchun yangi yilni yuboring (masalan: 2025):` },
      r: { step: 'rating', prompt: `⭐ «${m.titleUz}» uchun yangi reytingni yuboring (1–10):` },
      p: { step: 'poster', prompt: `📸 «${m.titleUz}» uchun yangi poster rasmini (yoki HTTPS URL) yuboring:` },
      m: { step: 'media', prompt: `🎥 «${m.titleUz}» uchun yangi Telegram post havolasini (yoki video) yuboring:` },
    };
    const cfg = fieldMap[field];
    if (!cfg) return { status: 'unknown_edit_field' };

    await deps.store.setAdminSession(userId, {
      flow: 'edit_movie',
      step: cfg.step,
      data: { movieId },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: cfg.prompt,
      reply_markup: cancelKeyboard(),
    });
    return { status: 'edit_field_prompt' };
  }

  if (data.startsWith('adm:dl_mv:')) {
    const id = data.slice('adm:dl_mv:'.length);
    const movies = await deps.loadAllMovies();
    const m = movies.find((x) => x.id === id);
    if (!m) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Film topilmadi.' });
      return { status: 'movie_not_found' };
    }
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `🗑 «${m.titleUz}» (${m.releaseYear}) filmini o‘chirishni tasdiqlaysizmi?`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:dl_ok:${m.id}`.slice(0, 64) },
            { text: '❌ BEKOR QILISH', callback_data: 'adm:dl_ls:0' },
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

  // ---- CATEGORIES CRUD (main admin only) ----
  if (data === 'adm:cats') {
    await sendCategoriesList(deps, chatId);
    return { status: 'categories_listed' };
  }
  if (data === 'adm:cat_seed') {
    const res = await deps.seedDefaultCategories();
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: res.ok
        ? `✅ Standart kategoriyalar tayyor! Qo‘shildi: ${res.added} ta, jami: ${res.total} ta.`
        : `⚠️ Xatolik: ${res.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📂 Kategoriyalar', callback_data: 'adm:cats' }]] },
    });
    return { status: res.ok ? 'categories_seeded' : 'categories_seed_failed' };
  }
  if (data === 'adm:cat_add') {
    await deps.store.setAdminSession(userId, {
      flow: 'add_category',
      step: 'name',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📂 Yangi kategoriya nomini kiriting (masalan: Jangari):',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'add_category_prompt' };
  }
  if (data.startsWith('adm:cat_vw:')) {
    const id = data.slice('adm:cat_vw:'.length);
    const categories = await deps.loadCategories();
    const cat = categories.find((c) => c.id === id);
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
    const id = data.slice('adm:cat_ed:'.length);
    await deps.store.setAdminSession(userId, {
      flow: 'edit_category',
      step: 'name',
      data: { id },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Kategoriya uchun yangi nom kiriting:',
      reply_markup: cancelKeyboard(),
    });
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
            { text: '❌ BEKOR QILISH', callback_data: 'adm:cats' },
          ],
        ],
      },
    });
    return { status: 'category_delete_confirm' };
  }
  if (data.startsWith('adm:cat_do:')) {
    const id = data.slice('adm:cat_do:'.length);
    const res = await deps.deleteCategory(id);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: res.ok ? '✅ Kategoriya o‘chirildi.' : `⚠️ Xatolik: ${res.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📂 Kategoriyalar', callback_data: 'adm:cats' }]] },
    });
    return { status: res.ok ? 'category_deleted' : 'category_delete_failed' };
  }

  // ---- MOVIE CHANNELS MANAGEMENT (main admin only) ----
  if (data === 'adm:mchs') {
    await sendMovieChannelsList(deps, chatId);
    return { status: 'movie_channels_listed' };
  }
  if (data === 'adm:mch_add') {
    await deps.store.setAdminSession(userId, {
      flow: 'add_movie_channel',
      step: 'title',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📢 YANGI KINO KANALI — 1/4\n\nKanal nomini kiriting (masalan: FILMPLAYX Jangari):',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'add_movie_channel_started' };
  }
  if (data.startsWith('adm:mch_ty:')) {
    const channelType: 'public' | 'private' =
      data.slice('adm:mch_ty:'.length) === 'prv' ? 'private' : 'public';
    const session = await deps.store.getAdminSession(userId);
    if (!session) return { status: 'wizard_expired' };

    if (session.flow === 'edit_movie_channel') {
      const list = await deps.loadMovieChannels();
      const target = list.find((c) => c.id === String(session.data.id || ''));
      if (target) {
        const upd = await deps.saveMovieChannel({ ...target, channelType });
        await deps.store.clearAdminSession(userId);
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: upd.ok ? `✅ Kanal turi yangilandi: ${movieChannelTypeText(channelType)}` : `⚠️ Xatolik: ${upd.error}`,
          reply_markup: { inline_keyboard: [[{ text: '📢 Kino kanallari', callback_data: 'adm:mchs' }]] },
        });
      }
      return { status: 'movie_channel_type_updated' };
    }

    if (session.flow === 'add_movie_channel') {
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'category',
        data: { ...session.data, channelType },
      });
      const categories = await deps.loadCategories();
      const rows: InlineButton[][] = categories.slice(0, 10).map((c) => [
        { text: c.nameUz, callback_data: `adm:mch_ct:${c.id}`.slice(0, 64) },
      ]);
      rows.push([{ text: '⏭ Barcha janrlar uchun', callback_data: 'adm:mch_ct:none' }]);
      rows.push([{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }]);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '🎭 4/4 — Ushbu kanal uchun kategoriya biriktirasizmi?',
        reply_markup: { inline_keyboard: rows },
      });
    }
    return { status: 'movie_channel_type_selected' };
  }
  if (data.startsWith('adm:mch_ct:')) {
    const catId = data.slice('adm:mch_ct:'.length);
    const session = await deps.store.getAdminSession(userId);
    if (!session || session.flow !== 'add_movie_channel') return { status: 'wizard_expired' };
    const saved = await deps.saveMovieChannel({
      title: String(session.data.title || ''),
      channelId: String(session.data.channelId || ''),
      inviteUrl: typeof session.data.inviteUrl === 'string' ? session.data.inviteUrl : undefined,
      channelType: session.data.channelType === 'private' ? 'private' : 'public',
      categoryId: catId === 'none' ? undefined : catId,
      isActive: true,
    });
    await deps.store.clearAdminSession(userId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: saved.ok
        ? `✅ Kino kanali qo‘shildi!\n\n📢 ${saved.channel.title}\n🆔 ${saved.channel.channelId}\n📂 ${movieChannelTypeText(saved.channel.channelType)}`
        : `⚠️ Saqlanmadi: ${saved.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📢 Kino kanallari', callback_data: 'adm:mchs' }]] },
    });
    return { status: saved.ok ? 'movie_channel_added' : 'movie_channel_add_failed' };
  }
  if (data.startsWith('adm:mch_vw:')) {
    await sendMovieChannelCard(deps, chatId, data.slice('adm:mch_vw:'.length));
    return { status: 'movie_channel_viewed' };
  }
  if (data.startsWith('adm:mch_tg:')) {
    const id = data.slice('adm:mch_tg:'.length);
    const list = await deps.loadMovieChannels();
    const ch = list.find((c) => c.id === id);
    if (!ch) return { status: 'movie_channel_not_found' };
    const r = await deps.toggleMovieChannel(id, !ch.isActive);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: r.ok ? `✅ «${ch.title}» endi ${!ch.isActive ? 'FAOL' : 'O‘CHIRILGAN'}.` : `⚠️ Xatolik: ${r.error}`,
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Kino kanallari', callback_data: 'adm:mchs' }]] },
    });
    return { status: 'movie_channel_toggled' };
  }
  if (data.startsWith('adm:mch_vr:')) {
    const id = data.slice('adm:mch_vr:'.length);
    const list = await deps.loadMovieChannels();
    const ch = list.find((c) => c.id === id);
    if (!ch) return { status: 'movie_channel_not_found' };
    const me = await deps.telegramCall<{ id: number }>('getMe');
    if (!me.ok || !me.result?.id) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Bot maʼlumoti olinmadi.' });
      return { status: 'verify_failed' };
    }
    const [cm, chatInfo, countResp] = await Promise.all([
      deps.telegramCall<{ status?: string }>('getChatMember', {
        chat_id: ch.channelId,
        user_id: me.result.id,
      }),
      deps.telegramCall<{ title?: string; type?: string }>('getChat', { chat_id: ch.channelId }),
      deps.telegramCall<number>('getChatMemberCount', { chat_id: ch.channelId }),
    ]);
    const botIsAdmin =
      cm.ok && (cm.result?.status === 'administrator' || cm.result?.status === 'creator');
    const memberCount = countResp.ok && typeof countResp.result === 'number' ? countResp.result : undefined;
    await deps.saveMovieChannel({
      ...ch,
      title: chatInfo.ok && chatInfo.result?.title ? chatInfo.result.title : ch.title,
      botIsAdmin,
      memberCount,
      lastCheckedAt: new Date().toISOString(),
    });
    const text = cm.ok
      ? [
          botIsAdmin ? '✅ BOT KANALDA ADMIN' : '⚠️ BOT ADMIN EMAS',
          '',
          `📢 ${chatInfo.result?.title || ch.title}`,
          `🆔 ${ch.channelId}`,
          `Status: ${cm.result?.status || 'unknown'}`,
          memberCount !== undefined ? `Aʼzolar: ${memberCount}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : `❌ Kanalni tekshirib bo‘lmadi.\nSabab: ${cm.description || 'Bot kanalga qo‘shilmagan'}`;
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text,
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:mch_vw:${ch.id}`.slice(0, 64) }]] },
    });
    return { status: 'movie_channel_verified' };
  }
  if (data.startsWith('adm:mch_ed:')) {
    const id = data.slice('adm:mch_ed:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Kino kanalining qaysi qismini tahrirlaysiz?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Nom', callback_data: `adm:mch_ef:${id}:t`.slice(0, 64) },
            { text: 'Kanal ID', callback_data: `adm:mch_ef:${id}:c`.slice(0, 64) },
          ],
          [
            { text: 'Havola', callback_data: `adm:mch_ef:${id}:u`.slice(0, 64) },
            { text: 'Turi', callback_data: `adm:mch_ef:${id}:k`.slice(0, 64) },
          ],
          [{ text: '⬅️ Orqaga', callback_data: `adm:mch_vw:${id}`.slice(0, 64) }],
        ],
      },
    });
    return { status: 'movie_channel_edit_menu' };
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
            [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
          ],
        },
      });
      return { status: 'movie_channel_edit_type' };
    }
    const prompts: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: '📢 Yangi kanal nomini kiriting:' },
      c: { step: 'channelId', prompt: '🆔 Yangi kanal ID (@username yoki -100...) kiriting:' },
      u: { step: 'inviteUrl', prompt: '🔗 Yangi Telegram havolasini kiriting (https://t.me/...):' },
    };
    const p = prompts[field];
    if (!p) return { status: 'unknown_mch_field' };
    await deps.store.setAdminSession(userId, {
      flow: 'edit_movie_channel',
      step: p.step,
      data: { id },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: p.prompt,
      reply_markup: cancelKeyboard(),
    });
    return { status: 'movie_channel_edit_prompt' };
  }
  if (data.startsWith('adm:mch_dl:')) {
    const id = data.slice('adm:mch_dl:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🗑 Ushbu kino kanalini o‘chirishni tasdiqlaysizmi?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:mch_do:${id}`.slice(0, 64) },
            { text: '❌ BEKOR QILISH', callback_data: 'adm:mchs' },
          ],
        ],
      },
    });
    return { status: 'movie_channel_delete_confirm' };
  }
  if (data.startsWith('adm:mch_do:')) {
    const id = data.slice('adm:mch_do:'.length);
    const r = await deps.deleteMovieChannel(id);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: r.ok ? '✅ Kino kanali o‘chirildi.' : `⚠️ Xatolik: ${r.error}`,
      reply_markup: { inline_keyboard: [[{ text: '📢 Kino kanallari', callback_data: 'adm:mchs' }]] },
    });
    return { status: r.ok ? 'movie_channel_deleted' : 'movie_channel_delete_failed' };
  }

  // ---- MANDATORY / PRIVATE SUBSCRIPTION CHANNELS (main admin only) ----
  if (data === 'adm:chs') {
    await sendChannelsList(deps, chatId);
    return { status: 'channels_listed' };
  }

  if (data === 'adm:ch_add') {
    await deps.store.setAdminSession(userId, {
      flow: 'add_channel',
      step: 'title',
      data: {},
      updatedAt: new Date().toISOString(),
    });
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
      const existingList = await deps.loadAllChannels();
      const target = existingList.find((c) => c.id === String(session.data.id || ''));
      if (target) {
        const upd = await deps.saveChannel({
          id: target.id,
          title: target.title,
          channelId: target.channelId,
          inviteUrl: target.inviteUrl,
          channelType,
          isEnabled: target.isEnabled,
        });
        await deps.store.clearAdminSession(userId);
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: upd.ok ? `✅ Kanal turi yangilandi: ${channelTypeText(channelType)}` : `⚠️ Xatolik: ${upd.error}`,
          reply_markup: { inline_keyboard: [[{ text: '⬅️ Kanallar', callback_data: 'adm:chs' }]] },
        });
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
          ? `✅ Kanal qo‘shildi!\n\n🔒 ${saved.channel.title}\n🆔 ${saved.channel.channelId}\n📂 ${channelTypeText(channelType)}\n\nEslatma: botni kanalga ADMIN qilib qo‘shing.`
          : `⚠️ Kanal saqlanmadi: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔒 Kanallar ro‘yxati', callback_data: 'adm:chs' }]] },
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
    const channels = await deps.loadAllChannels();
    const ch = channels.find((c) => c.id === id);
    if (!ch) return { status: 'channel_not_found' };
    const r = await deps.toggleChannel(id, !ch.isEnabled);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: r.ok
        ? `✅ «${ch.title}» endi ${!ch.isEnabled ? 'FAOL' : 'O‘CHIRILGAN'}.`
        : `⚠️ Xatolik: ${r.error}`,
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Kanallar', callback_data: 'adm:chs' }]] },
    });
    return { status: 'channel_toggled' };
  }

  if (data.startsWith('adm:ch_vr:')) {
    const id = data.slice('adm:ch_vr:'.length);
    const channels = await deps.loadAllChannels();
    const ch = channels.find((c) => c.id === id);
    if (!ch) return { status: 'channel_not_found' };
    const me = await deps.telegramCall<{ id: number }>('getMe');
    if (!me.ok || !me.result?.id) {
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Bot maʼlumoti olinmadi.' });
      return { status: 'verify_failed' };
    }
    const [cm, countResp] = await Promise.all([
      deps.telegramCall<{ status?: string; can_invite_users?: boolean }>('getChatMember', {
        chat_id: ch.channelId,
        user_id: me.result.id,
      }),
      deps.telegramCall<number>('getChatMemberCount', { chat_id: ch.channelId }),
    ]);
    const isAdmin =
      cm.ok && (cm.result?.status === 'administrator' || cm.result?.status === 'creator');
    const lines = cm.ok
      ? [
          isAdmin ? '✅ BOT ADMIN HUQUQIGA EGA' : '⚠️ BOT ADMIN EMAS',
          '',
          `🔒 ${ch.title}`,
          `🆔 ${ch.channelId}`,
          `Status: ${cm.result?.status || 'unknown'}`,
          `Taklif havolasi huquqi: ${cm.result?.can_invite_users ? 'Ha' : 'Yo‘q'}`,
          ...(countResp.ok && typeof countResp.result === 'number'
            ? [`Aʼzolar soni: ${countResp.result}`]
            : []),
        ]
      : [
          '❌ KANALNI TEKSHIRIB BO‘LMADI',
          '',
          `🔒 ${ch.title}`,
          `Sabab: ${cm.description || 'Bot kanalga qo‘shilmagan'}`,
        ];
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      reply_markup: {
        inline_keyboard: [[{ text: '⬅️ Orqaga', callback_data: `adm:ch_vw:${ch.id}`.slice(0, 64) }]],
      },
    });
    return { status: 'channel_verified' };
  }

  if (data.startsWith('adm:ch_ed:')) {
    const id = data.slice('adm:ch_ed:'.length);
    const channels = await deps.loadAllChannels();
    const ch = channels.find((c) => c.id === id);
    if (!ch) return { status: 'channel_not_found' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `✏️ «${ch.title}» — nimani tahrirlaysiz?`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: 'Nom', callback_data: `adm:ch_ef:${ch.id}:t`.slice(0, 64) },
            { text: 'Kanal ID', callback_data: `adm:ch_ef:${ch.id}:c`.slice(0, 64) },
          ],
          [
            { text: 'Invite URL', callback_data: `adm:ch_ef:${ch.id}:u`.slice(0, 64) },
            { text: 'Turi', callback_data: `adm:ch_ef:${ch.id}:k`.slice(0, 64) },
          ],
          [{ text: '⬅️ Orqaga', callback_data: `adm:ch_vw:${ch.id}`.slice(0, 64) }],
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
      await deps.store.setAdminSession(userId, {
        flow: 'edit_channel',
        step: 'type',
        data: { id },
        updatedAt: new Date().toISOString(),
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📂 Kanal turini tanlang:',
        reply_markup: {
          inline_keyboard: [
            [{ text: 'Ochiq kanal', callback_data: 'adm:ch_t:pub' }],
            [{ text: 'Yopiq (taklif) kanal', callback_data: 'adm:ch_t:prv' }],
            [{ text: 'So‘rov (zayavka) kanal', callback_data: 'adm:ch_t:req' }],
            [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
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
    await deps.store.setAdminSession(userId, {
      flow: 'edit_channel',
      step: p.step,
      data: { id },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: p.prompt,
      reply_markup: cancelKeyboard(),
    });
    return { status: 'channel_edit_prompt' };
  }

  if (data.startsWith('adm:ch_dl:')) {
    const id = data.slice('adm:ch_dl:'.length);
    const channels = await deps.loadAllChannels();
    const ch = channels.find((c) => c.id === id);
    if (!ch) return { status: 'channel_not_found' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `🗑 «${ch.title}» kanalini o‘chirishni tasdiqlaysizmi?`,
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:ch_do:${ch.id}`.slice(0, 64) },
            { text: '❌ BEKOR QILISH', callback_data: 'adm:chs' },
          ],
        ],
      },
    });
    return { status: 'channel_delete_confirm' };
  }

  if (data.startsWith('adm:ch_do:')) {
    const id = data.slice('adm:ch_do:'.length);
    const r = await deps.deleteChannel(id);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: r.ok ? '✅ Kanal o‘chirildi.' : `⚠️ O‘chirib bo‘lmadi: ${r.error}`,
      reply_markup: { inline_keyboard: [[{ text: '🔒 Kanallar', callback_data: 'adm:chs' }]] },
    });
    return { status: r.ok ? 'channel_deleted' : 'channel_delete_failed' };
  }

  // ---- USERS & ADMINS (main admin only) ----
  if (data === 'adm:usr') {
    await sendUsersOverview(deps, chatId);
    return { status: 'users_listed' };
  }
  if (data === 'adm:usr_srch') {
    await deps.store.setAdminSession(userId, {
      flow: 'search_user',
      step: 'query',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🔎 Foydalanuvchi Telegram ID, @username yoki ismini yozing:',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'user_search_prompt' };
  }

  if (data === 'adm:ad_add') {
    await deps.store.setAdminSession(userId, {
      flow: 'add_admin',
      step: 'id',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '➕ Yangi administratorning raqamli Telegram ID sini yuboring (masalan: 123456789):',
      reply_markup: cancelKeyboard(),
    });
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
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '➖ O‘chirish uchun administratorni tanlang:',
      reply_markup: { inline_keyboard: rows },
    });
    return { status: 'remove_admin_list' };
  }

  if (data.startsWith('adm:ad_rm:')) {
    const targetId = Number(data.slice('adm:ad_rm:'.length));
    if (!Number.isInteger(targetId) || targetId <= 0) return { status: 'invalid_admin_id' };
    if (deps.isMainAdmin(targetId)) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⛔ Asosiy administratorni o‘chirib bo‘lmaydi.',
      });
      return { status: 'cannot_remove_main_admin' };
    }
    const removed = await deps.store.removeBotAdmin(targetId);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: removed ? `✅ Administrator o‘chirildi: ${targetId}` : '⚠️ Administrator topilmadi.',
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    deps.log('info', 'bot_admin_removed', { by: userId, targetId, removed });
    return { status: 'admin_removed' };
  }

  // ---- BROADCAST & PROMO BANNERS (main admin only) ----
  if (data === 'adm:bc_menu') {
    await sendBroadcastMenu(deps, chatId);
    return { status: 'broadcast_menu' };
  }
  if (data === 'adm:bc') {
    await deps.store.setAdminSession(userId, {
      flow: 'broadcast',
      step: 'content',
      data: {},
      updatedAt: new Date().toISOString(),
    });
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
        ? await deps.telegramCall('sendPhoto', {
            chat_id: u.chatId,
            photo: bcPhoto,
            ...(bcText ? { caption: bcText.slice(0, 1020) } : {}),
          })
        : await deps.telegramCall('sendMessage', {
            chat_id: u.chatId,
            text: bcText.slice(0, 4000),
          });
      if (!r.ok && r.error_code === 429) {
        const retryAfter = Number(
          (r as unknown as { parameters?: { retry_after?: number } }).parameters?.retry_after || 2
        );
        await sleep(Math.min(10, Math.max(1, retryAfter)) * 1000);
        r = bcPhoto
          ? await deps.telegramCall('sendPhoto', {
              chat_id: u.chatId,
              photo: bcPhoto,
              ...(bcText ? { caption: bcText.slice(0, 1020) } : {}),
            })
          : await deps.telegramCall('sendMessage', {
              chat_id: u.chatId,
              text: bcText.slice(0, 4000),
            });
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

  if (data === 'adm:bns') {
    await sendBannersList(deps, chatId);
    return { status: 'banners_listed' };
  }
  if (data === 'adm:bn_add') {
    await deps.store.setAdminSession(userId, {
      flow: 'add_banner',
      step: 'title',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🖼 YANGI BANNER — 1/3\n\nBanner sarlavhasini kiriting:',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'add_banner_prompt' };
  }
  if (data.startsWith('adm:bn_vw:')) {
    const id = data.slice('adm:bn_vw:'.length);
    const banners = await deps.loadPromoBanners();
    const b = banners.find((x) => x.id === id);
    if (!b) return { status: 'banner_not_found' };
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        `🖼 ${b.titleUz}`,
        b.bodyUz ? b.bodyUz : '',
        b.targetUrl ? `🔗 ${b.targetUrl}` : '',
        `👆 Bosishlar: ${b.clicksCount || 0}`,
        `Holat: ${b.isEnabled ? '✅ Faol' : '⏸ O‘chirilgan'}`,
      ]
        .filter(Boolean)
        .join('\n'),
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: b.isEnabled ? '⏸ O‘chirish' : '🟢 Yoqish',
              callback_data: `adm:bn_tg:${b.id}`.slice(0, 64),
            },
            { text: '🗑 O‘chirish', callback_data: `adm:bn_dl:${b.id}`.slice(0, 64) },
          ],
          [{ text: '⬅️ Bannerlar', callback_data: 'adm:bns' }],
        ],
      },
    });
    return { status: 'banner_viewed' };
  }
  if (data.startsWith('adm:bn_tg:')) {
    const id = data.slice('adm:bn_tg:'.length);
    const banners = await deps.loadPromoBanners();
    const b = banners.find((x) => x.id === id);
    if (!b) return { status: 'banner_not_found' };
    await deps.togglePromoBanner(id, !b.isEnabled);
    await sendBannersList(deps, chatId);
    return { status: 'banner_toggled' };
  }
  if (data.startsWith('adm:bn_dl:')) {
    const id = data.slice('adm:bn_dl:'.length);
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🗑 Ushbu bannerni o‘chirishni tasdiqlaysizmi?',
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Ha, o‘chirish', callback_data: `adm:bn_do:${id}`.slice(0, 64) },
            { text: '❌ BEKOR QILISH', callback_data: 'adm:bns' },
          ],
        ],
      },
    });
    return { status: 'banner_delete_confirm' };
  }
  if (data.startsWith('adm:bn_do:')) {
    const id = data.slice('adm:bn_do:'.length);
    await deps.deletePromoBanner(id);
    await sendBannersList(deps, chatId);
    return { status: 'banner_deleted' };
  }

  // ---- SETTINGS (main admin only) ----
  if (data === 'adm:set') {
    await sendSettingsPanel(deps, chatId);
    return { status: 'settings_viewed' };
  }
  if (data === 'adm:set_name') {
    await deps.store.setAdminSession(userId, {
      flow: 'edit_setting',
      step: 'siteName',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '✏️ Yangi platforma nomini kiriting (masalan: FILMPLAYX):',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'edit_setting_name' };
  }
  if (data === 'adm:set_ch') {
    await deps.store.setAdminSession(userId, {
      flow: 'edit_setting',
      step: 'primaryMovieChannelUrl',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '🔗 Asosiy kino kanal havolasini kiriting (https://t.me/...):',
      reply_markup: cancelKeyboard(),
    });
    return { status: 'edit_setting_channel' };
  }

  return { status: 'unknown_admin_callback' };
}

function extractVideoFileId(msg: BotAdminMessage): string {
  if (msg.video?.file_id) return msg.video.file_id;
  if (msg.document?.file_id && (msg.document.mime_type || '').startsWith('video/')) {
    return msg.document.file_id;
  }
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

  const session: AdminSessionRecord | null = await deps.store.getAdminSession(userId);
  if (!session) return { handled: false };

  const allowed = await deps.isAnyAdmin(userId);
  if (!allowed) {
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

  // ---- SEARCH MOVIE ----
  if (session.flow === 'search_movie') {
    await deps.store.clearAdminSession(userId);
    if (!text) return { handled: true, status: 'search_empty' };
    await sendMovieList(deps, chatId, 'view', 0, text);
    return { handled: true, status: 'movie_searched' };
  }

  // ---- SEARCH USER (main admin) ----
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
            const handle = u.username ? ` @${u.username}` : '';
            return `${i + 1}. ${name}${handle} — ${u.telegramId}`;
          })
        : ['Hech kim topilmadi.'];
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [`🔎 Qidiruv: «${text}» (${found.length} ta)`, '', ...lines].join('\n'),
      reply_markup: { inline_keyboard: [[{ text: '⬅️ Foydalanuvchilar', callback_data: 'adm:usr' }]] },
    });
    return { handled: true, status: 'user_searched' };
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
        if (dl.ok) {
          posterUrl = dl.url;
        } else {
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
          text: '📸 Iltimos, film posteri (rasm) yoki HTTPS havola yuboring (yoki «⏭ O‘tkazib yuborish»).',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_p' }],
              [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'invalid_poster' };
      }
      if (backToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, {
          ...session.data,
          posterUrl,
          telegramPosterFileId,
        });
      } else {
        await promptStep(deps, chatId, userId, session, 'title', {
          posterUrl,
          telegramPosterFileId,
        });
      }
      return { handled: true, status: 'poster_received' };
    }

    if (session.step === 'title') {
      if (!text || text.length > 180) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Film nomini (1–180 belgi) kiriting:',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'invalid_title' };
      }
      if (backToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, { ...session.data, titleUz: text });
      } else {
        await promptStep(deps, chatId, userId, session, 'description', { titleUz: text });
      }
      return { handled: true, status: 'title_received' };
    }

    if (session.step === 'description') {
      if (!text || text.length > 3000) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Film tavsifini (1–3000 belgi) kiriting:',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'invalid_description' };
      }
      if (backToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, { ...session.data, descriptionUz: text });
      } else {
        await promptStep(deps, chatId, userId, session, 'genre', { descriptionUz: text });
      }
      return { handled: true, status: 'description_received' };
    }

    if (session.step === 'year') {
      const year = Number(text);
      if (!Number.isInteger(year) || year < 1900 || year > 2035) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ To‘g‘ri yil kiriting (1900–2035):',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'invalid_year' };
      }
      if (backToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, { ...session.data, releaseYear: year });
      } else {
        await promptStep(deps, chatId, userId, session, 'language', { releaseYear: year });
      }
      return { handled: true, status: 'year_received' };
    }

    if (session.step === 'language') {
      if (!text || text.length > 40) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Tilni tugmadan tanlang yoki yozing:',
          reply_markup: buildLanguageKeyboard(),
        });
        return { handled: true, status: 'invalid_language' };
      }
      if (backToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, { ...session.data, language: text });
      } else {
        await promptStep(deps, chatId, userId, session, 'rating', { language: text });
      }
      return { handled: true, status: 'language_received' };
    }

    if (session.step === 'rating') {
      const normalized = text.replace(',', '.');
      const r = Number(normalized);
      if (!Number.isFinite(r) || r < 1 || r > 10) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Reyting 1 dan 10 gacha bo‘lishi kerak (masalan: 8.5) yoki «⏭ O‘tkazib yuborish»:',
          reply_markup: {
            inline_keyboard: [
              [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_r' }],
              [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'invalid_rating' };
      }
      const rounded = Math.round(r * 10) / 10;
      if (backToPreview) {
        await finishAddMoviePreview(deps, chatId, userId, { ...session.data, editorialRating: rounded });
      } else {
        await promptStep(deps, chatId, userId, session, 'channel', { editorialRating: rounded });
      }
      return { handled: true, status: 'rating_received' };
    }

    if (session.step === 'media') {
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

      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ To‘g‘ri Telegram kanal post havolasini (https://t.me/kanal/123 yoki https://t.me/c/12345/12) yoki film videosini yuboring:',
        reply_markup: cancelKeyboard(),
      });
      return { handled: true, status: 'invalid_media' };
    }
  }

  // ---- EDIT MOVIE STEPS ----
  if (session.flow === 'edit_movie') {
    const movieId = String(session.data.movieId || '');
    let patch: Parameters<BotAdminDeps['updateMovieField']>[1] | null = null;
    if (session.step === 'title' && text && text.length <= 180) {
      patch = { titleUz: text, titleRu: text };
    } else if (session.step === 'description' && text && text.length <= 3000) {
      patch = { descriptionUz: text, descriptionRu: text };
    } else if (session.step === 'year') {
      const y = Number(text);
      if (Number.isInteger(y) && y >= 1900 && y <= 2035) patch = { releaseYear: y };
    } else if (session.step === 'language' && text && text.length <= 40) {
      patch = { language: text };
    } else if (session.step === 'rating') {
      const r = Number(text.replace(',', '.'));
      if (Number.isFinite(r) && r >= 1 && r <= 10) patch = { editorialRating: Math.round(r * 10) / 10 };
    } else if (session.step === 'quality' && text && text.length <= 40) {
      patch = { quality: text };
    } else if (session.step === 'poster') {
      if (Array.isArray(msg.photo) && msg.photo.length > 0) {
        const dl = await deps.downloadTelegramPhoto(msg.photo[msg.photo.length - 1].file_id);
        if (dl.ok) patch = { posterUrl: dl.url };
      } else if (text && deps.isSafeHttpsUrl(text)) {
        patch = { posterUrl: text };
      }
    } else if (session.step === 'media') {
      const vid = extractVideoFileId(msg);
      if (vid) {
        const cleanBot = (deps.botUsername || 'PlayxFilm_bot').replace(/^@/, '');
        patch = {
          deliveryMode: 'bot_video',
          telegramVideoFileId: vid,
          telegramChannelId: 'bot_upload',
          telegramMessageId: msg.message_id || 1,
          telegramPostUrl: `https://t.me/${cleanBot}`,
        };
      } else {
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
    }

    if (!patch) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Qiymat noto‘g‘ri. Qaytadan kiriting:',
        reply_markup: cancelKeyboard(),
      });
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

  // ---- CATEGORY ADD / EDIT (main admin) ----
  if (session.flow === 'add_category' || session.flow === 'edit_category') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (!text || text.length > 60) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Kategoriya nomi 1–60 belgi bo‘lsin:',
        reply_markup: cancelKeyboard(),
      });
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

  // ---- MOVIE CHANNELS ADD / EDIT (main admin) ----
  if (session.flow === 'add_movie_channel' || session.flow === 'edit_movie_channel') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (session.flow === 'add_movie_channel') {
      if (session.step === 'title' && text) {
        await deps.store.setAdminSession(userId, {
          ...session,
          step: 'channelId',
          data: { ...session.data, title: text.slice(0, 120) },
        });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '🆔 2/4 — Kanal ID sini kiriting (@username yoki -1001234567890):',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'mch_title_received' };
      }
      if (session.step === 'channelId' && text.length >= 2) {
        const autoUrl = text.startsWith('@') ? `https://t.me/${text.slice(1)}` : '';
        await deps.store.setAdminSession(userId, {
          ...session,
          step: 'type',
          data: { ...session.data, channelId: text.slice(0, 128), inviteUrl: autoUrl },
        });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '📂 3/4 — Kanal turini tanlang:',
          reply_markup: {
            inline_keyboard: [
              [{ text: '📢 Ochiq kanal', callback_data: 'adm:mch_ty:pub' }],
              [{ text: '🔒 Yopiq (maxfiy) kanal', callback_data: 'adm:mch_ty:prv' }],
              [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'mch_id_received' };
      }
    }
    if (session.flow === 'edit_movie_channel') {
      const id = String(session.data.id || '');
      const list = await deps.loadMovieChannels();
      const ch = list.find((c) => c.id === id);
      if (!ch) {
        await deps.store.clearAdminSession(userId);
        return { handled: true, status: 'mch_not_found' };
      }
      const next = { ...ch };
      if (session.step === 'title' && text) next.title = text.slice(0, 120);
      else if (session.step === 'channelId' && text.length >= 2) next.channelId = text.slice(0, 128);
      else if (session.step === 'inviteUrl' && deps.isSafeTelegramUrl(text)) next.inviteUrl = text;
      else {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Noto‘g‘ri qiymat. Qaytadan kiriting:',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'mch_edit_invalid' };
      }
      const saved = await deps.saveMovieChannel(next);
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: saved.ok ? '✅ Kino kanali yangilandi!' : `⚠️ Xatolik: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '📢 Kino kanallari', callback_data: 'adm:mchs' }]] },
      });
      return { handled: true, status: 'mch_edit_saved' };
    }
  }

  // ---- ADD / EDIT MANDATORY CHANNEL (main admin only) ----
  if (session.flow === 'add_channel' || session.flow === 'edit_channel') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }

    if (session.flow === 'add_channel') {
      if (session.step === 'title' && text) {
        await deps.store.setAdminSession(userId, {
          ...session,
          step: 'channelId',
          data: { ...session.data, title: text.slice(0, 120) },
        });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '🆔 2/4 — Kanal ID sini kiriting (@username yoki -1001234567890):',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'ch_title_received' };
      }
      if (session.step === 'channelId' && text.length >= 2) {
        await deps.store.setAdminSession(userId, {
          ...session,
          step: 'inviteUrl',
          data: { ...session.data, channelId: text.slice(0, 128) },
        });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '🔗 3/4 — Taklif havolasini kiriting (masalan: https://t.me/+... yoki https://t.me/kanal):',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'ch_id_received' };
      }
      if (session.step === 'inviteUrl') {
        if (!deps.isSafeTelegramUrl(text)) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text: '⚠️ Havola https://t.me/... ko‘rinishida bo‘lishi kerak:',
            reply_markup: cancelKeyboard(),
          });
          return { handled: true, status: 'ch_invalid_url' };
        }
        await deps.store.setAdminSession(userId, {
          ...session,
          step: 'type',
          data: { ...session.data, inviteUrl: text },
        });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '📂 4/4 — Kanal turini tanlang:',
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Ochiq kanal', callback_data: 'adm:ch_t:pub' }],
              [{ text: 'Yopiq (taklif) kanal', callback_data: 'adm:ch_t:prv' }],
              [{ text: 'So‘rov (zayavka) kanal', callback_data: 'adm:ch_t:req' }],
              [{ text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'ch_url_received' };
      }
    }

    if (session.flow === 'edit_channel') {
      const id = String(session.data.id || '');
      const list = await deps.loadAllChannels();
      const ch = list.find((c) => c.id === id);
      if (!ch) {
        await deps.store.clearAdminSession(userId);
        await deps.telegramCall('sendMessage', { chat_id: chatId, text: '⚠️ Kanal topilmadi.' });
        return { handled: true, status: 'ch_not_found' };
      }
      const next = {
        id: ch.id,
        title: ch.title,
        channelId: ch.channelId,
        inviteUrl: ch.inviteUrl,
        channelType: (ch.channelType || 'public') as MandatoryChannelType,
        isEnabled: ch.isEnabled,
      };
      if (session.step === 'title' && text) next.title = text.slice(0, 120);
      else if (session.step === 'channelId' && text.length >= 2) next.channelId = text.slice(0, 128);
      else if (session.step === 'inviteUrl' && deps.isSafeTelegramUrl(text)) next.inviteUrl = text;
      else {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Noto‘g‘ri qiymat. Qaytadan kiriting:',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'ch_edit_invalid' };
      }
      const saved = await deps.saveChannel(next);
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: saved.ok ? '✅ Kanal yangilandi!' : `⚠️ Xatolik: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔒 Kanallar', callback_data: 'adm:chs' }]] },
      });
      return { handled: true, status: 'ch_edit_saved' };
    }
  }

  // ---- ADD ADMIN (main admin only) ----
  if (session.flow === 'add_admin') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (!/^\d{5,15}$/.test(text)) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Faqat raqamli Telegram ID kiriting (masalan: 123456789):',
        reply_markup: cancelKeyboard(),
      });
      return { handled: true, status: 'invalid_admin_id' };
    }
    const newId = Number(text);
    await deps.store.addBotAdmin(newId, userId);
    await deps.store.clearAdminSession(userId);
    deps.log('info', 'bot_admin_added', { by: userId, newAdminId: newId });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `✅ Yangi administrator qo‘shildi!\n\n🆔 ID: ${newId}\n\nU endi /admin buyrug‘i orqali kino qo‘shishi, tahrirlashi va o‘chirishi mumkin.`,
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { handled: true, status: 'admin_added' };
  }

  // ---- ADD PROMO BANNER (main admin) ----
  if (session.flow === 'add_banner') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    if (session.step === 'title' && text) {
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'body',
        data: { ...session.data, titleUz: text.slice(0, 120) },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📄 2/3 — Qisqa tavsif yozing (yoki "-" yozib o‘tkazib yuboring):',
        reply_markup: cancelKeyboard(),
      });
      return { handled: true, status: 'banner_title_received' };
    }
    if (session.step === 'body') {
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'targetUrl',
        data: { ...session.data, bodyUz: text === '-' ? '' : text.slice(0, 300) },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '🔗 3/3 — Havola kiriting (https://...) yoki "-" yozing:',
        reply_markup: cancelKeyboard(),
      });
      return { handled: true, status: 'banner_body_received' };
    }
    if (session.step === 'targetUrl') {
      const targetUrl = text === '-' ? '' : text;
      if (targetUrl && !deps.isSafeHttpsUrl(targetUrl)) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Havola https:// bilan boshlanishi kerak (yoki "-" yozing):',
          reply_markup: cancelKeyboard(),
        });
        return { handled: true, status: 'banner_invalid_url' };
      }
      const saved = await deps.savePromoBanner({
        titleUz: String(session.data.titleUz || ''),
        bodyUz: typeof session.data.bodyUz === 'string' ? session.data.bodyUz : '',
        buttonLabelUz: 'Batafsil',
        targetUrl: targetUrl || undefined,
        isEnabled: true,
      });
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: saved.ok ? '✅ Reklama banneri qo‘shildi!' : `⚠️ Xatolik: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🖼 Bannerlar', callback_data: 'adm:bns' }]] },
      });
      return { handled: true, status: saved.ok ? 'banner_added' : 'banner_add_failed' };
    }
  }

  // ---- EDIT SETTINGS (main admin) ----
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
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '⚠️ Noto‘g‘ri qiymat. Qaytadan kiriting:',
      reply_markup: cancelKeyboard(),
    });
    return { handled: true, status: 'setting_invalid' };
  }

  // ---- BROADCAST CONTENT (main admin only) ----
  if (session.flow === 'broadcast' && session.step === 'content') {
    if (!deps.isMainAdmin(userId)) {
      await deps.store.clearAdminSession(userId);
      await deps.telegramCall('sendMessage', { chat_id: chatId, text: MAIN_ADMIN_ONLY_TEXT });
      return { handled: true, status: 'main_admin_only' };
    }
    const photoFileId =
      Array.isArray(msg.photo) && msg.photo.length > 0 ? msg.photo[msg.photo.length - 1].file_id : '';
    if (!text && !photoFileId) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '⚠️ Matn yoki rasm yuboring:',
        reply_markup: cancelKeyboard(),
      });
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
            { text: '❌ BEKOR QILISH', callback_data: 'adm:cancel' },
          ],
        ],
      },
    });
    return { handled: true, status: 'broadcast_confirm' };
  }

  return { handled: false };
}
