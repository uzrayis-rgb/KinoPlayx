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
  categoryIds: string[];
  posterUrl: string;
  telegramChannelId: string;
  telegramMessageId: number;
  telegramPostUrl: string;
  telegramVideoFileId?: string;
  deliveryMode?: 'channel_post' | 'bot_video';
  createdAt?: string;
}

export interface AdminChannelRecord extends PublicMandatoryChannel {
  sortOrder: number;
  createdAt?: string;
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
  saveMovie: (input: {
    id?: string;
    titleUz: string;
    descriptionUz: string;
    releaseYear: number;
    categoryIds: string[];
    quality: string;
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
      categoryIds: string[];
      quality: string;
      posterUrl: string;
      telegramPostUrl: string;
      telegramChannelId: string;
      telegramMessageId: number;
      telegramVideoFileId: string;
      deliveryMode: 'channel_post' | 'bot_video';
    }>
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteMovie: (movieId: string) => Promise<{ ok: true } | { ok: false; error: string }>;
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
  getStatsExtras: () => Promise<{ botMode: string; storageMode: string; pendingJoinRequests: number }>;
  log: (level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>) => void;
}

const PAGE_SIZE = 8;

const QUALITY_MAP: Record<string, string> = {
  '4k': '4K UHD',
  '1080p': 'Full HD 1080p',
  '720p': 'HD 720p',
  cam: 'CAMRip',
};

function channelTypeText(t?: MandatoryChannelType): string {
  if (t === 'join_request') return 'So‘rov (zayavka)';
  if (t === 'private') return 'Yopiq (taklif)';
  return 'Ochiq';
}

function cancelKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [[{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }]],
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
    rows.push([{ text: '📢 Majburiy obuna kanallari', callback_data: 'adm:chs' }]);
    rows.push([
      { text: '➕ Admin qo‘shish', callback_data: 'adm:ad_add' },
      { text: '➖ Adminni o‘chirish', callback_data: 'adm:ad_dl' },
    ]);
    rows.push([{ text: '📢 Reklama yuborish', callback_data: 'adm:bc' }]);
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
  rows.push([{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }]);
  return { inline_keyboard: rows };
}

function buildQualityKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [
      [
        { text: '4K UHD', callback_data: 'adm:mv_q:4k' },
        { text: 'Full HD 1080p', callback_data: 'adm:mv_q:1080p' },
      ],
      [
        { text: 'HD 720p', callback_data: 'adm:mv_q:720p' },
        { text: 'CAMRip', callback_data: 'adm:mv_q:cam' },
      ],
      [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
    ],
  };
}

function buildMoviePreviewText(
  data: Record<string, unknown>,
  categories: PublicCategory[]
): string {
  const title = String(data.titleUz || '');
  const desc = String(data.descriptionUz || '');
  const year = Number(data.releaseYear || 0);
  const quality = String(data.quality || '—');
  const catIds = Array.isArray(data.categoryIds) ? (data.categoryIds as string[]) : [];
  const genres = catIds
    .map((id) => categories.find((c) => c.id === id)?.nameUz)
    .filter(Boolean)
    .join(', ');
  const delivery =
    data.deliveryMode === 'bot_video'
      ? '📤 Botga yuklangan video'
      : `🔗 ${String(data.telegramPostUrl || '')}`;
  const shortDesc = desc.length > 600 ? `${desc.slice(0, 597)}...` : desc;

  return [
    '🎬 FILM PREVIEW',
    '',
    `📌 Nomi: ${title}`,
    `📅 Yil: ${year}`,
    `🎭 Janr: ${genres || 'Tanlanmagan'}`,
    `🎞 Sifat: ${quality}`,
    `📺 Manba: ${delivery}`,
    '',
    shortDesc,
    '',
    'Barchasi to‘g‘ri bo‘lsa, «✅ Saqlash» tugmasini bosing.',
  ].join('\n');
}

async function sendMovieList(
  deps: BotAdminDeps,
  chatId: number,
  mode: 'view' | 'edit' | 'delete',
  page: number
): Promise<void> {
  const movies = await deps.loadAllMovies();
  if (movies.length === 0) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📚 Katalogda hali filmlar mavjud emas.',
      reply_markup: {
        inline_keyboard: [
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
  const heading =
    mode === 'edit'
      ? `✏️ Tahrirlash uchun film tanlang (${movies.length} ta):`
      : mode === 'delete'
      ? `🗑 O‘chirish uchun film tanlang (${movies.length} ta):`
      : `📚 Barcha kinolar (${movies.length} ta):`;

  const rows: InlineButton[][] = slice.map((m) => [
    {
      text: `${m.titleUz} (${m.releaseYear})${m.quality ? ` · ${m.quality}` : ''}`.slice(0, 60),
      callback_data: `${prefix}${m.id}`.slice(0, 64),
    },
  ]);

  const navRow: InlineButton[] = [];
  if (safePage > 0) navRow.push({ text: '⬅️ Oldingi', callback_data: `${navPrefix}${safePage - 1}` });
  if (safePage < totalPages - 1) navRow.push({ text: 'Keyingi ➡️', callback_data: `${navPrefix}${safePage + 1}` });
  if (navRow.length > 0) rows.push(navRow);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: `${heading}\nSahifa: ${safePage + 1}/${totalPages}`,
    reply_markup: { inline_keyboard: rows },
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
  rows.push([{ text: '➕ Kanal qo‘shish', callback_data: 'adm:ch_add' }]);
  rows.push([{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]);

  const text =
    channels.length === 0
      ? '📢 Hali majburiy obuna kanallari qo‘shilmagan.\n\n«➕ Kanal qo‘shish» tugmasi orqali kanal qo‘shing.'
      : `📢 MAJBURIY OBUNA KANALLARI (${channels.length} ta)\n\nBoshqarish uchun kanalni tanlang:`;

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
    `📢 ${ch.title}`,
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
  const [movies, categories, channels, userStats, admins, extras] = await Promise.all([
    deps.loadAllMovies(),
    deps.loadCategories(),
    deps.loadAllChannels(),
    deps.store.getSubscriptionStats(),
    deps.store.listBotAdmins(),
    deps.getStatsExtras(),
  ]);

  const enabledChannels = channels.filter((c) => c.isEnabled).length;

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      '📊 FILMPLAYX STATISTIKA',
      '',
      `🎬 Filmlar: ${movies.length}`,
      `🎭 Kategoriyalar: ${categories.length}`,
      `📢 Majburiy kanallar: ${enabledChannels} faol / ${channels.length} jami`,
      `⏳ Kutilayotgan zayavkalar: ${extras.pendingJoinRequests}`,
      '',
      `👥 Bot foydalanuvchilari: ${userStats.totalUsers}`,
      `✅ Tasdiqlangan obunachilar: ${userStats.verifiedSubscribers}`,
      `📅 Bugun faol: ${userStats.activeToday}`,
      `👮 Qo‘shimcha adminlar: ${admins.length}`,
      '',
      `⚙️ Rejim: ${extras.botMode}`,
      `💾 Baza: ${extras.storageMode}`,
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [[{ text: '⬅️ Admin panel', callback_data: 'adm:home' }]],
    },
  });
}

async function finishAddMoviePreview(
  deps: BotAdminDeps,
  chatId: number,
  userId: number,
  data: Record<string, unknown>
): Promise<void> {
  const categories = await deps.loadCategories();
  await deps.store.setAdminSession(userId, {
    flow: 'add_movie',
    step: 'confirm',
    data,
    updatedAt: new Date().toISOString(),
  });

  const text = buildMoviePreviewText(data, categories);
  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '✅ Saqlash', callback_data: 'adm:mv_save' },
        { text: '❌ Bekor qilish', callback_data: 'adm:cancel' },
      ],
    ],
  };

  const telegramPosterFileId = typeof data.telegramPosterFileId === 'string' ? data.telegramPosterFileId : '';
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
    'adm:chs',
    'adm:ch_add',
    'adm:ch_t:',
    'adm:ch_vw:',
    'adm:ch_tg:',
    'adm:ch_ed:',
    'adm:ch_ef:',
    'adm:ch_vr:',
    'adm:ch_dl:',
    'adm:ch_do:',
    'adm:ad_add',
    'adm:ad_dl',
    'adm:ad_rm:',
    'adm:bc',
    'adm:bc_send',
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

  // Statistics
  if (data === 'adm:stats') {
    await sendStats(deps, chatId);
    return { status: 'admin_stats' };
  }

  // ---- ADD MOVIE WIZARD ----
  if (data === 'adm:add_mv') {
    await deps.store.setAdminSession(userId, {
      flow: 'add_movie',
      step: 'poster',
      data: { categoryIds: [] },
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '🎬 YANGI FILM QO‘SHISH — 1/7 qadam',
        '',
        '📸 Film posterini (rasm) yuboring yoki HTTPS rasm havolasini kiriting:',
      ].join('\n'),
      reply_markup: {
        inline_keyboard: [
          [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_poster' }],
          [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
        ],
      },
    });
    return { status: 'wizard_add_movie_started' };
  }

  if (data === 'adm:mv_skip_poster') {
    const session = await deps.store.getAdminSession(userId);
    if (session?.flow === 'add_movie') {
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'title',
        data: { ...session.data, posterUrl: '', telegramPosterFileId: '' },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📝 2/7 qadam — Film nomini kiriting:',
        reply_markup: cancelKeyboard(),
      });
    }
    return { status: 'wizard_skip_poster' };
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
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'quality',
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '🎞 6/7 qadam — Film sifatini tanlang yoki matn qilib yozing:',
        reply_markup: buildQualityKeyboard(),
      });
    }
    return { status: 'wizard_cat_done' };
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
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'media',
        data: { ...session.data, quality },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: [
          '🎥 7/7 qadam — Film videosini yuboring YOKI Telegram kanal post havolasini kiriting:',
          '',
          'Masalan: https://t.me/kanal_nomi/123',
        ].join('\n'),
        reply_markup: cancelKeyboard(),
      });
    }
    return { status: 'wizard_quality_selected' };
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
      categoryIds: Array.isArray(d.categoryIds) ? (d.categoryIds as string[]) : [],
      quality: String(d.quality || 'Full HD 1080p'),
      posterUrl: String(d.posterUrl || ''),
      telegramPostUrl: String(d.telegramPostUrl || ''),
      telegramChannelId: String(d.telegramChannelId || ''),
      telegramMessageId: Number(d.telegramMessageId || 1),
      telegramVideoFileId: typeof d.telegramVideoFileId === 'string' ? d.telegramVideoFileId : undefined,
      deliveryMode: d.deliveryMode === 'bot_video' ? 'bot_video' : 'channel_post',
    });

    await deps.store.clearAdminSession(userId);
    if (!saved.ok) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: `⚠️ Film saqlanmadi: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
      });
      return { status: 'movie_save_failed' };
    }

    deps.log('info', 'bot_admin_movie_saved', { adminId: userId, movieId: saved.movie.id, mode: saved.movie.deliveryMode });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '✅ FILM MUVAFFAQIYATLI SAQLANDI!',
        '',
        `🎬 ${saved.movie.titleUz}`,
        `🏷 Kod: ${saved.movie.code}`,
        `📅 Yil: ${saved.movie.releaseYear}`,
        `🎞 Sifat: ${saved.movie.quality || '—'}`,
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

  // ---- LIST / VIEW / EDIT / DELETE MOVIES ----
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
      `🎞 Sifat: ${m.quality || '—'}`,
      `📺 Manba: ${m.deliveryMode === 'bot_video' || m.telegramVideoFileId ? 'Bot video' : m.telegramPostUrl}`,
      '',
      (m.descriptionUz || '').slice(0, 500),
    ].join('\n');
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
            { text: '🎞 Sifat', callback_data: `adm:ed_f:${m.id}:q`.slice(0, 64) },
            { text: '📸 Poster', callback_data: `adm:ed_f:${m.id}:p`.slice(0, 64) },
          ],
          [{ text: '🎥 Video / havola', callback_data: `adm:ed_f:${m.id}:m`.slice(0, 64) }],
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

    const fieldMap: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: `📝 «${m.titleUz}» uchun yangi nomni yuboring:` },
      d: { step: 'description', prompt: `📄 «${m.titleUz}» uchun yangi tavsifni yuboring:` },
      y: { step: 'year', prompt: `📅 «${m.titleUz}» uchun yangi chiqarilgan yilni yuboring (masalan: 2025):` },
      p: { step: 'poster', prompt: `📸 «${m.titleUz}» uchun yangi poster rasmini (yoki HTTPS URL) yuboring:` },
      m: { step: 'media', prompt: `🎥 «${m.titleUz}» uchun yangi video yoki Telegram post havolasini yuboring:` },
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

  // ---- CHANNELS MANAGEMENT (main admin only) ----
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
      text: '📢 YANGI KANAL QO‘SHISH — 1/4\n\nKanal nomini kiriting:',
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
          ? `✅ Kanal qo‘shildi!\n\n📢 ${saved.channel.title}\n🆔 ${saved.channel.channelId}\n📂 ${channelTypeText(channelType)}\n\nEslatma: botni kanalga ADMIN qilib qo‘shing.`
          : `⚠️ Kanal saqlanmadi: ${saved.error}`,
        reply_markup: { inline_keyboard: [[{ text: '📢 Kanallar ro‘yxati', callback_data: 'adm:chs' }]] },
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
          `📢 ${ch.title}`,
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
          `📢 ${ch.title}`,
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
            [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
          ],
        },
      });
      return { status: 'channel_edit_type' };
    }
    const prompts: Record<string, { step: string; prompt: string }> = {
      t: { step: 'title', prompt: '📢 Yangi kanal nomini kiriting:' },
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
            { text: '❌ Bekor qilish', callback_data: 'adm:chs' },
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
      reply_markup: { inline_keyboard: [[{ text: '📢 Kanallar', callback_data: 'adm:chs' }]] },
    });
    return { status: r.ok ? 'channel_deleted' : 'channel_delete_failed' };
  }

  // ---- ADMIN ROLES (main admin only) ----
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

  // ---- BROADCAST (main admin only) ----
  if (data === 'adm:bc') {
    await deps.store.setAdminSession(userId, {
      flow: 'broadcast',
      step: 'content',
      data: {},
      updatedAt: new Date().toISOString(),
    });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: '📢 REKLAMA YUBORISH\n\nBarcha foydalanuvchilarga yuboriladigan matn yoki rasm (caption bilan) yuboring:',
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
      const r = bcPhoto
        ? await deps.telegramCall('sendPhoto', {
            chat_id: u.chatId,
            photo: bcPhoto,
            ...(bcText ? { caption: bcText.slice(0, 1020) } : {}),
          })
        : await deps.telegramCall('sendMessage', {
            chat_id: u.chatId,
            text: bcText.slice(0, 4000),
          });
      if (r.ok) sent += 1;
      else failed += 1;
    }

    deps.log('info', 'bot_admin_broadcast_sent', { by: userId, sent, failed, total: users.length });
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: `✅ Reklama yuborish yakunlandi!\n\n📨 Yuborildi: ${sent}\n❌ Xatolik: ${failed}`,
      reply_markup: { inline_keyboard: [[{ text: '🔐 Admin panel', callback_data: 'adm:home' }]] },
    });
    return { status: 'broadcast_sent' };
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

  // ---- ADD MOVIE STEPS ----
  if (session.flow === 'add_movie') {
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
              [{ text: '⏭ O‘tkazib yuborish', callback_data: 'adm:mv_skip_poster' }],
              [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
            ],
          },
        });
        return { handled: true, status: 'invalid_poster' };
      }
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'title',
        data: { ...session.data, posterUrl, telegramPosterFileId },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📝 2/7 qadam — Film nomini kiriting:',
        reply_markup: cancelKeyboard(),
      });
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
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'description',
        data: { ...session.data, titleUz: text },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📄 3/7 qadam — Film tavsifini (qisqacha mazmuni) kiriting:',
        reply_markup: cancelKeyboard(),
      });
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
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'year',
        data: { ...session.data, descriptionUz: text },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: '📅 4/7 qadam — Film chiqqan yilni kiriting (masalan: 2025):',
        reply_markup: cancelKeyboard(),
      });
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
      const categories = await deps.loadCategories();
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'genre',
        data: { ...session.data, releaseYear: year, categoryIds: [] },
      });
      if (categories.length === 0) {
        await deps.store.setAdminSession(userId, {
          ...session,
          step: 'quality',
          data: { ...session.data, releaseYear: year, categoryIds: [] },
        });
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '🎞 6/7 qadam — Film sifatini tanlang yoki yozing:',
          reply_markup: buildQualityKeyboard(),
        });
      } else {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '🎭 5/7 qadam — Film janrini tanlang (bir nechta tanlash mumkin), so‘ng «✅ Davom etish» bosing:',
          reply_markup: buildCategoryPickerKeyboard(categories, []),
        });
      }
      return { handled: true, status: 'year_received' };
    }

    if (session.step === 'quality') {
      if (!text || text.length > 40) {
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ Sifatni tugmadan tanlang yoki yozing (masalan: Full HD 1080p):',
          reply_markup: buildQualityKeyboard(),
        });
        return { handled: true, status: 'invalid_quality' };
      }
      await deps.store.setAdminSession(userId, {
        ...session,
        step: 'media',
        data: { ...session.data, quality: text },
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text: [
          '🎥 7/7 qadam — Film videosini yuboring YOKI Telegram kanal post havolasini kiriting:',
          '',
          'Masalan: https://t.me/kanal_nomi/123',
        ].join('\n'),
        reply_markup: cancelKeyboard(),
      });
      return { handled: true, status: 'quality_received' };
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
        text: '⚠️ Film videosini fayl sifatida yuklang YOKI to‘g‘ri Telegram kanal post havolasini yuboring (masalan: https://t.me/kanal/123):',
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

  // ---- ADD / EDIT CHANNEL (main admin only) ----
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
              [{ text: '❌ Bekor qilish', callback_data: 'adm:cancel' }],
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
        reply_markup: { inline_keyboard: [[{ text: '📢 Kanallar', callback_data: 'adm:chs' }]] },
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
        '📢 REKLAMA PREVIEW',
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
