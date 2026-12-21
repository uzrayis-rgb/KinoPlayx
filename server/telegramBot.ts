import type { BotLang, BotStore, BotUserRecord } from './botStore.ts';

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
  categoryIds: string[];
  telegramPostUrl: string;
  averageRating: number;
  viewsCount: number;
}

export interface PublicCategory {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  sortOrder: number;
}

export interface PublicMandatoryChannel {
  id: string;
  title: string;
  channelId: string;
  inviteUrl: string;
  isEnabled: boolean;
}

export interface InlineButton {
  text: string;
  url?: string;
  callback_data?: string;
  web_app?: { url: string };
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
    message?: { chat: { id: number }; message_id?: number };
    data?: string;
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
  appUrl: string;
  botUsername: string;
  telegramCall: <T = unknown>(method: string, body?: Record<string, unknown>) => Promise<TelegramCallResult<T>>;
  loadMovies: () => Promise<PublicCatalogMovie[]>;
  loadCategories: () => Promise<PublicCategory[]>;
  loadMandatoryChannels: () => Promise<PublicMandatoryChannel[]>;
  log: (level: 'info' | 'warn' | 'error', event: string, meta?: Record<string, unknown>) => void;
}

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

function escapeName(name: string): string {
  return name.replace(/[\r\n]/g, ' ').trim().slice(0, 60) || 'Viewer';
}

function formatDurationText(minutes: number, lang: BotLang): string {
  if (!minutes || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return lang === 'uz' ? `${m} daq` : `${m} мин`;
  if (m === 0) return lang === 'uz' ? `${h} soat` : `${h} ч`;
  return lang === 'uz' ? `${h} s ${m} daq` : `${h} ч ${m} мин`;
}

function buildLanguageKeyboard(): { inline_keyboard: InlineButton[][] } {
  return {
    inline_keyboard: [
      [
        { text: "O'zbekcha", callback_data: 'lang_uz' },
        { text: 'Русский', callback_data: 'lang_ru' },
      ],
    ],
  };
}

function buildMainMenuKeyboard(lang: BotLang, appUrl: string): { inline_keyboard: InlineButton[][] } {
  const rows: InlineButton[][] = [];
  if (appUrl && isSafeHttpsUrl(appUrl)) {
    rows.push([
      {
        text: lang === 'uz' ? '🎬 PLAYX KINO NI OCHISH' : '🎬 ОТКРЫТЬ PLAYX KINO',
        web_app: { url: appUrl },
      },
    ]);
  }
  rows.push(
    [
      { text: lang === 'uz' ? 'Kino qidirish' : 'Поиск фильмов', callback_data: 'menu_search' },
      { text: lang === 'uz' ? 'Kategoriyalar' : 'Категории', callback_data: 'menu_categories' },
    ],
    [
      { text: lang === 'uz' ? 'Top filmlar' : 'Топ фильмов', callback_data: 'menu_top' },
      { text: lang === 'uz' ? 'Saralanganlar' : 'Избранное', callback_data: 'menu_favorites' },
    ],
    [
      { text: lang === 'uz' ? 'Premium' : 'Premium', callback_data: 'menu_premium' },
      { text: lang === 'uz' ? 'Profil' : 'Профиль', callback_data: 'menu_profile' },
    ],
    [
      { text: lang === 'uz' ? 'Tilni oʻzgartirish' : 'Сменить язык', callback_data: 'menu_lang' },
    ]
  );
  return { inline_keyboard: rows };
}

function buildBackRow(lang: BotLang, extra?: InlineButton): InlineButton[][] {
  const row: InlineButton[] = [];
  if (extra) row.push(extra);
  row.push({
    text: lang === 'uz' ? 'Asosiy menyu' : 'Главное меню',
    callback_data: 'menu_home',
  });
  return [row];
}

function buildWelcomeText(user: BotUserRecord, isNew: boolean, lang: BotLang, hasMiniApp: boolean): string {
  const name = escapeName(user.firstName);
  if (lang === 'uz') {
    const headline = isNew
      ? `🎬 Assalomu alaykum, ${name}! PLAYX KINO ga xush kelibsiz.`
      : `🎬 Qaytganingiz bilan, ${name}! PLAYX KINO siz bilan.`;
    return [
      headline,
      '',
      "O'zbek va Rus tillaridagi saralangan filmlar katalogi — barchasi bitta qulay Telegram Mini App ichida.",
      '',
      hasMiniApp
        ? 'Pastdagi «PLAYX KINO NI OCHISH» tugmasini bosing yoki film kodini (masalan: PX-1001) yuboring:'
        : 'Film kodini yuboring (masalan: PX-1001), nomini yozing yoki menyudan tanlang:',
    ].join('\n');
  }
  const headline = isNew
    ? `🎬 Здравствуйте, ${name}! Добро пожаловать в PLAYX KINO.`
    : `🎬 С возвращением, ${name}! Рады видеть вас в PLAYX KINO.`;
  return [
    headline,
    '',
    'Премиальный каталог фильмов на узбекском и русском языках — прямо внутри Telegram Mini App.',
    '',
    hasMiniApp
      ? 'Нажмите «ОТКРЫТЬ PLAYX KINO» ниже или отправьте код фильма (например: PX-1001):'
      : 'Отправьте код фильма (например: PX-1001), название или выберите раздел ниже:',
  ].join('\n');
}

export async function checkUserSubscriptions(
  deps: BotDependencies,
  telegramUserId: number
): Promise<{
  subscribedAll: boolean;
  missing: PublicMandatoryChannel[];
  checked: number;
  configErrors: Array<{ channelId: string; error: string }>;
}> {
  const channels = await deps.loadMandatoryChannels();
  if (channels.length === 0) {
    return { subscribedAll: true, missing: [], checked: 0, configErrors: [] };
  }

  const missing: PublicMandatoryChannel[] = [];
  const configErrors: Array<{ channelId: string; error: string }> = [];

  for (const ch of channels) {
    const resp = await deps.telegramCall<{ status?: string }>('getChatMember', {
      chat_id: ch.channelId,
      user_id: telegramUserId,
    });

    if (!resp.ok) {
      const desc = resp.description || 'Unknown getChatMember error';
      deps.log('warn', 'subscription_check_api_error', {
        channelId: ch.channelId,
        error: desc,
      });
      // Distinguish misconfigured channel vs actual non-member so logs explain why
      if (
        /chat not found|bot is not a member|member list is inaccessible|need administrator|forbidden/i.test(
          desc
        )
      ) {
        configErrors.push({ channelId: ch.channelId, error: desc });
      }
      missing.push(ch);
      continue;
    }

    const status = resp.result?.status;
    const isMember = status === 'member' || status === 'administrator' || status === 'creator';
    if (!isMember) {
      missing.push(ch);
    }
  }

  const subscribedAll = missing.length === 0;
  await deps.store.setSubscriptionStatus(telegramUserId, subscribedAll);
  return { subscribedAll, missing, checked: channels.length, configErrors };
}

function buildSubscriptionPrompt(
  missing: PublicMandatoryChannel[],
  lang: BotLang
): { text: string; reply_markup: { inline_keyboard: InlineButton[][] } } {
  const rows: InlineButton[][] = [];
  for (const ch of missing) {
    if (isSafeTelegramUrl(ch.inviteUrl)) {
      rows.push([
        {
          text:
            lang === 'uz'
              ? `📢 KANALGA A'ZO BO'LISH: ${ch.title}`
              : `📢 ПОДПИСАТЬСЯ: ${ch.title}`,
          url: ch.inviteUrl,
        },
      ]);
    }
  }
  rows.push([
    {
      text: lang === 'uz' ? '✅ OBUNANI TEKSHIRISH' : '✅ ПРОВЕРИТЬ ПОДПИСКУ',
      callback_data: 'check_sub',
    },
  ]);

  const missingLines = missing.map((ch, idx) => `${idx + 1}. ${ch.title}`);

  const text =
    lang === 'uz'
      ? [
          "🔒 PLAYX KINO Mini App va botdan foydalanish uchun quyidagi majburiy kanallarga a'zo bo'ling:",
          '',
          ...missingLines,
          '',
          "Barcha kanallarga obuna bo'lgach, «✅ OBUNANI TEKSHIRISH» tugmasini bosing.",
        ].join('\n')
      : [
          '🔒 Чтобы открыть PLAYX KINO Mini App и пользоваться ботом, подпишитесь на обязательные каналы:',
          '',
          ...missingLines,
          '',
          'После подписки нажмите «✅ ПРОВЕРИТЬ ПОДПИСКУ».',
        ].join('\n');

  return { text, reply_markup: { inline_keyboard: rows } };
}

function formatMovieCard(
  m: PublicCatalogMovie,
  lang: BotLang,
  isFav: boolean
): { text: string; reply_markup: { inline_keyboard: InlineButton[][] } } {
  const title = (lang === 'uz' ? m.titleUz : m.titleRu) || m.titleUz || m.titleRu;
  const rawDesc = (lang === 'uz' ? m.descriptionUz : m.descriptionRu) || '';
  const desc = rawDesc.length > 500 ? `${rawDesc.slice(0, 497)}...` : rawDesc;
  const ratingText = m.averageRating > 0 ? `${m.averageRating.toFixed(1)} / 5` : '—';

  const lines =
    lang === 'uz'
      ? [
          title,
          '',
          `Kod: ${m.code}`,
          `Yil: ${m.releaseYear}`,
          `Davomiyligi: ${formatDurationText(m.durationMinutes, lang)}`,
          `Til: ${m.language}`,
          `Reyting: ${ratingText}`,
          ...(desc ? ['', desc] : []),
        ]
      : [
          title,
          '',
          `Код: ${m.code}`,
          `Год: ${m.releaseYear}`,
          `Длительность: ${formatDurationText(m.durationMinutes, lang)}`,
          `Язык: ${m.language}`,
          `Рейтинг: ${ratingText}`,
          ...(desc ? ['', desc] : []),
        ];

  const rows: InlineButton[][] = [];
  if (isSafeTelegramUrl(m.telegramPostUrl)) {
    rows.push([
      {
        text: lang === 'uz' ? 'FILMNI TOMOSHA QILISH' : 'СМОТРЕТЬ ФИЛЬМ',
        url: m.telegramPostUrl,
      },
    ]);
  }
  rows.push([
    {
      text: isFav
        ? lang === 'uz'
          ? 'Saralanganlardan olish'
          : 'Убрать из избранного'
        : lang === 'uz'
        ? 'Saralanganlarga qoʻshish'
        : 'В избранное',
      callback_data: isFav ? `fav_rem:${m.id}` : `fav_add:${m.id}`,
    },
    {
      text: lang === 'uz' ? 'Asosiy menyu' : 'Главное меню',
      callback_data: 'menu_home',
    },
  ]);

  return {
    text: lines.join('\n').slice(0, 4000),
    reply_markup: { inline_keyboard: rows },
  };
}

async function sendMainMenu(
  deps: BotDependencies,
  chatId: number,
  user: BotUserRecord,
  isNew: boolean
): Promise<void> {
  const hasMiniApp = Boolean(deps.appUrl && isSafeHttpsUrl(deps.appUrl));
  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: buildWelcomeText(user, isNew, user.language, hasMiniApp),
    reply_markup: buildMainMenuKeyboard(user.language, deps.appUrl),
  });
}

async function sendPremiumMenu(
  deps: BotDependencies,
  chatId: number,
  user: BotUserRecord
): Promise<void> {
  const lang = user.language;
  const active = Boolean(
    user.isPremium && (!user.premiumUntil || new Date(user.premiumUntil).getTime() > Date.now())
  );
  const expires = user.premiumUntil ? user.premiumUntil.slice(0, 10) : '';
  const text =
    lang === 'uz'
      ? [
          '👑 PLAYX KINO PREMIUM',
          '',
          active
            ? `Status: FAOL${expires ? ` (${expires} gacha)` : ''}`
            : 'Status: Bepul tarif',
          '',
          '• Reklamasiz kino katalogi',
          '• Eksklyuziv Premium filmlar va kategoriyalar',
          '• Kengaytirilgan saralanganlar limiti',
          '',
          "Tariflarni ko'rish uchun PLAYX KINO Mini App ni oching.",
        ].join('\n')
      : [
          '👑 PLAYX KINO PREMIUM',
          '',
          active
            ? `Статус: АКТИВЕН${expires ? ` (до ${expires})` : ''}`
            : 'Статус: Бесплатный тариф',
          '',
          '• Каталог без рекламы',
          '• Эксклюзивные Premium фильмы и категории',
          '• Расширенный лимит избранного',
          '',
          'Откройте PLAYX KINO Mini App, чтобы выбрать тариф.',
        ].join('\n');

  const extra =
    deps.appUrl && isSafeHttpsUrl(deps.appUrl)
      ? {
          text: lang === 'uz' ? '🎬 Mini App ni ochish' : '🎬 Открыть Mini App',
          web_app: { url: deps.appUrl },
        }
      : undefined;

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: { inline_keyboard: buildBackRow(lang, extra) },
  });
}

async function sendLanguagePicker(
  deps: BotDependencies,
  chatId: number,
  firstName: string,
  isNew: boolean
): Promise<void> {
  const safeName = escapeName(firstName);
  const text = isNew
    ? [
        `Assalomu alaykum, ${safeName}! / Здравствуйте, ${safeName}!`,
        '',
        'PLAYX KINO botiga xush kelibsiz.',
        'Добро пожаловать в бот PLAYX KINO.',
        '',
        'Davom etish uchun tilni tanlang / Выберите язык для продолжения:',
      ].join('\n')
    : 'Tilni tanlang / Выберите язык:';

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: buildLanguageKeyboard(),
  });
}

async function sendCategoriesMenu(
  deps: BotDependencies,
  chatId: number,
  lang: BotLang
): Promise<void> {
  const cats = await deps.loadCategories();
  if (cats.length === 0) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text:
        lang === 'uz'
          ? 'Kategoriyalar hali kiritilmagan. Keyinroq qayta urinib koʻring.'
          : 'Категории пока не добавлены. Попробуйте позже.',
      reply_markup: { inline_keyboard: buildBackRow(lang) },
    });
    return;
  }

  const rows: InlineButton[][] = [];
  for (let i = 0; i < cats.length && i < 20; i += 2) {
    const row: InlineButton[] = [];
    for (const c of cats.slice(i, i + 2)) {
      const label = (lang === 'uz' ? c.nameUz : c.nameRu) || c.slug;
      row.push({ text: label, callback_data: `cat:${c.slug.slice(0, 48)}` });
    }
    rows.push(row);
  }
  rows.push(...buildBackRow(lang));

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: lang === 'uz' ? 'Kategoriyani tanlang:' : 'Выберите категорию:',
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendTopMoviesMenu(
  deps: BotDependencies,
  chatId: number,
  lang: BotLang
): Promise<void> {
  const movies = await deps.loadMovies();
  const top = [...movies]
    .sort((a, b) => b.averageRating - a.averageRating || b.viewsCount - a.viewsCount)
    .slice(0, 10);

  if (top.length === 0) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text:
        lang === 'uz'
          ? 'Katalogda hali filmlar mavjud emas.'
          : 'В каталоге пока нет фильмов.',
      reply_markup: { inline_keyboard: buildBackRow(lang) },
    });
    return;
  }

  const lines = top.map((m, i) => {
    const title = lang === 'uz' ? m.titleUz : m.titleRu;
    const score = m.averageRating > 0 ? `${m.averageRating.toFixed(1)}/5` : '—';
    return `${i + 1}. ${title} — ${m.code} (${score})`;
  });

  const rows: InlineButton[][] = top.slice(0, 5).map((m) => [
    {
      text: `${m.code} — ${(lang === 'uz' ? m.titleUz : m.titleRu).slice(0, 32)}`,
      callback_data: `movie:${m.id.slice(0, 48)}`,
    },
  ]);
  rows.push(...buildBackRow(lang));

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [lang === 'uz' ? 'TOP 10 FILMLAR:' : 'ТОП-10 ФИЛЬМОВ:', '', ...lines].join('\n'),
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendFavoritesMenu(
  deps: BotDependencies,
  chatId: number,
  user: BotUserRecord
): Promise<void> {
  const lang = user.language;
  if (user.favoriteMovieIds.length === 0) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text:
        lang === 'uz'
          ? 'Saralanganlar roʻyxatingiz boʻsh. Film kartochkasidan «Saralanganlarga qoʻshish» tugmasini bosing.'
          : 'Ваш список избранного пуст. Нажмите «В избранное» в карточке любого фильма.',
      reply_markup: {
        inline_keyboard: buildBackRow(lang, {
          text: lang === 'uz' ? 'Kino qidirish' : 'Поиск фильмов',
          callback_data: 'menu_search',
        }),
      },
    });
    return;
  }

  const allMovies = await deps.loadMovies();
  const favMovies = user.favoriteMovieIds
    .map((id) => allMovies.find((m) => m.id === id))
    .filter((m): m is PublicCatalogMovie => Boolean(m))
    .slice(0, 10);

  if (favMovies.length === 0) {
    await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text:
        lang === 'uz'
          ? 'Saqlangan filmlar katalogdan topilmadi.'
          : 'Сохранённые фильмы не найдены в каталоге.',
      reply_markup: { inline_keyboard: buildBackRow(lang) },
    });
    return;
  }

  const rows: InlineButton[][] = favMovies.map((m) => [
    {
      text: `${m.code} — ${(lang === 'uz' ? m.titleUz : m.titleRu).slice(0, 28)}`,
      callback_data: `movie:${m.id.slice(0, 48)}`,
    },
    {
      text: lang === 'uz' ? 'Oʻchirish' : 'Удалить',
      callback_data: `fav_rem:${m.id.slice(0, 48)}`,
    },
  ]);
  rows.push(...buildBackRow(lang));

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text:
      lang === 'uz'
        ? `Saralangan filmlar (${favMovies.length}):`
        : `Избранные фильмы (${favMovies.length}):`,
    reply_markup: { inline_keyboard: rows },
  });
}

async function sendProfileMenu(
  deps: BotDependencies,
  chatId: number,
  user: BotUserRecord
): Promise<void> {
  const lang = user.language;
  const cleanBot = deps.botUsername.replace(/^@/, '').trim();
  const refLine = cleanBot
    ? `https://t.me/${cleanBot}?start=ref_${user.telegramId}`
    : deps.appUrl
    ? `${deps.appUrl.replace(/\/$/, '')}/?ref=${user.telegramId}`
    : '';

  const text =
    lang === 'uz'
      ? [
          'PROFILINGIZ',
          '',
          `Ism: ${escapeName(user.firstName)}`,
          `Telegram ID: ${user.telegramId}`,
          `Til: O'zbekcha`,
          `Saralanganlar: ${user.favoriteMovieIds.length}`,
          `Qidiruvlar: ${user.searchCount}`,
          `Taklif qilinganlar: ${user.referralCount}`,
          `A'zo bo'lgan sana: ${user.joinedAt.slice(0, 10)}`,
          ...(refLine ? ['', `Referal havola: ${refLine}`] : []),
        ].join('\n')
      : [
          'ВАШ ПРОФИЛЬ',
          '',
          `Имя: ${escapeName(user.firstName)}`,
          `Telegram ID: ${user.telegramId}`,
          `Язык: Русский`,
          `Избранное: ${user.favoriteMovieIds.length}`,
          `Поисков: ${user.searchCount}`,
          `Приглашено: ${user.referralCount}`,
          `Дата регистрации: ${user.joinedAt.slice(0, 10)}`,
          ...(refLine ? ['', `Реферальная ссылка: ${refLine}`] : []),
        ].join('\n');

  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: {
      inline_keyboard: buildBackRow(lang, {
        text: lang === 'uz' ? 'Tilni oʻzgartirish' : 'Сменить язык',
        callback_data: 'menu_lang',
      }),
    },
  });
}

async function sendSearchPrompt(
  deps: BotDependencies,
  chatId: number,
  lang: BotLang
): Promise<void> {
  const text =
    lang === 'uz'
      ? [
          'KINO QIDIRISH',
          '',
          "Istalgan film kodini (masalan: PX-1001) yoki nomining bir qismini shu chatga yuboring.",
          "Qidiruv O'zbek va Rus tillarida birdek ishlaydi.",
        ].join('\n')
      : [
          'ПОИСК ФИЛЬМОВ',
          '',
          'Отправьте код фильма (например: PX-1001) или часть названия прямо в этот чат.',
          'Поиск работает на узбекском и русском языках.',
        ].join('\n');
  await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: { inline_keyboard: buildBackRow(lang) },
  });
}

function parseStartCommand(text: string): { isStart: boolean; referralParam: string } {
  const match = text.match(/^\/start(?:@[a-zA-Z0-9_]+)?(?:\s+([a-zA-Z0-9_\-]+))?/);
  if (!match) return { isStart: false, referralParam: '' };
  const rawParam = match[1] || '';
  const referralParam = rawParam.startsWith('ref_') ? rawParam.slice(4) : rawParam;
  return { isStart: true, referralParam };
}

function normalizeCommand(text: string): string {
  return text.trim().split(/\s+/)[0].replace(/@[a-zA-Z0-9_]+$/, '').toLowerCase();
}

export async function handleTelegramUpdate(
  deps: BotDependencies,
  update: TelegramUpdate
): Promise<{ status: string }> {
  // 1. Deduplicate Telegram retries by update_id
  if (typeof update.update_id === 'number') {
    const isFresh = await deps.store.markUpdateProcessed(update.update_id);
    if (!isFresh) {
      deps.log('info', 'duplicate_update_skipped', { updateId: update.update_id });
      return { status: 'duplicate' };
    }
  }

  try {
    // 2. Callback Query Handling (Inline Buttons)
    if (update.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message?.chat.id;
      const userId = cb.from.id;
      const data = cb.data || '';

      if (!chatId) {
        await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id });
        return { status: 'ignored_no_chat' };
      }

      const { user } = await deps.store.upsertUserOnActivity({
        telegramUserId: userId,
        chatId,
        firstName: cb.from.first_name,
        lastName: cb.from.last_name,
        username: cb.from.username,
        languageCode: cb.from.language_code,
      });

      // Language selection is always allowed before subscription gate
      if (data === 'lang_uz' || data === 'lang_ru') {
        const nextLang: BotLang = data === 'lang_uz' ? 'uz' : 'ru';
        const updated = (await deps.store.setLanguage(userId, nextLang)) || {
          ...user,
          language: nextLang,
          hasSelectedLanguage: true,
        };
        await deps.telegramCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text: nextLang === 'uz' ? "O'zbekcha tanlandi" : 'Выбран русский язык',
        });

        // After selecting language, check mandatory subscription
        const sub = await checkUserSubscriptions(deps, userId);
        if (!sub.subscribedAll) {
          const prompt = buildSubscriptionPrompt(sub.missing, nextLang);
          await deps.telegramCall('sendMessage', { chat_id: chatId, ...prompt });
          return { status: 'lang_set_subscription_required' };
        }
        await sendMainMenu(deps, chatId, updated, !user.hasSelectedLanguage);
        return { status: 'lang_set_menu_shown' };
      }

      if (data === 'menu_lang') {
        await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id });
        await sendLanguagePicker(deps, chatId, user.firstName, false);
        return { status: 'menu_lang_shown' };
      }

      // Subscription verification button (always performs live getChatMember)
      if (data === 'check_sub') {
        const sub = await checkUserSubscriptions(deps, userId);
        if (sub.subscribedAll) {
          await deps.telegramCall('answerCallbackQuery', {
            callback_query_id: cb.id,
            text: user.language === 'uz' ? 'Obuna tasdiqlandi!' : 'Подписка подтверждена!',
          });
          await sendMainMenu(deps, chatId, { ...user, isVerifiedMember: true }, false);
          return { status: 'sub_verified' };
        }
        await deps.telegramCall('answerCallbackQuery', {
          callback_query_id: cb.id,
          text:
            user.language === 'uz'
              ? "Hali barcha kanallarga a'zo bo'lmadingiz."
              : 'Вы ещё не подписаны на все обязательные каналы.',
          show_alert: true,
        });
        const prompt = buildSubscriptionPrompt(sub.missing, user.language);
        await deps.telegramCall('sendMessage', { chat_id: chatId, ...prompt });
        return { status: 'sub_missing' };
      }

      // Check subscription before unlocking catalog buttons
      const sub = await checkUserSubscriptions(deps, userId);
      if (!sub.subscribedAll) {
        await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id });
        const prompt = buildSubscriptionPrompt(sub.missing, user.language);
        await deps.telegramCall('sendMessage', { chat_id: chatId, ...prompt });
        return { status: 'blocked_sub' };
      }

      await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id });

      if (data === 'menu_home') {
        await sendMainMenu(deps, chatId, user, false);
        return { status: 'menu_home' };
      }
      if (data === 'menu_search') {
        await sendSearchPrompt(deps, chatId, user.language);
        return { status: 'menu_search' };
      }
      if (data === 'menu_categories') {
        await sendCategoriesMenu(deps, chatId, user.language);
        return { status: 'menu_categories' };
      }
      if (data === 'menu_top') {
        await sendTopMoviesMenu(deps, chatId, user.language);
        return { status: 'menu_top' };
      }
      if (data === 'menu_favorites') {
        await sendFavoritesMenu(deps, chatId, user);
        return { status: 'menu_favorites' };
      }
      if (data === 'menu_profile') {
        await sendProfileMenu(deps, chatId, user);
        return { status: 'menu_profile' };
      }
      if (data === 'menu_premium') {
        await sendPremiumMenu(deps, chatId, user);
        return { status: 'menu_premium' };
      }

      if (data.startsWith('cat:')) {
        const slug = data.slice(4);
        const [cats, movies] = await Promise.all([deps.loadCategories(), deps.loadMovies()]);
        const cat = cats.find((c) => c.slug === slug || c.id === slug);
        const filtered = movies.filter(
          (m) => m.categoryIds.includes(slug) || (cat ? m.categoryIds.includes(cat.id) : false)
        );
        if (filtered.length === 0) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text:
              user.language === 'uz'
                ? 'Bu kategoriyada hozircha filmlar yoʻq.'
                : 'В этой категории пока нет фильмов.',
            reply_markup: {
              inline_keyboard: buildBackRow(user.language, {
                text: user.language === 'uz' ? 'Kategoriyalar' : 'Категории',
                callback_data: 'menu_categories',
              }),
            },
          });
          return { status: 'cat_empty' };
        }
        const rows: InlineButton[][] = filtered.slice(0, 10).map((m) => [
          {
            text: `${m.code} — ${(user.language === 'uz' ? m.titleUz : m.titleRu).slice(0, 32)}`,
            callback_data: `movie:${m.id.slice(0, 48)}`,
          },
        ]);
        rows.push(
          ...buildBackRow(user.language, {
            text: user.language === 'uz' ? 'Kategoriyalar' : 'Категории',
            callback_data: 'menu_categories',
          })
        );
        const catTitle = cat
          ? user.language === 'uz'
            ? cat.nameUz
            : cat.nameRu
          : slug;
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: `${catTitle} (${filtered.length}):`,
          reply_markup: { inline_keyboard: rows },
        });
        return { status: 'cat_list' };
      }

      if (data.startsWith('movie:')) {
        const movieId = data.slice(6);
        const movies = await deps.loadMovies();
        const found = movies.find((m) => m.id === movieId);
        if (!found) {
          await deps.telegramCall('sendMessage', {
            chat_id: chatId,
            text:
              user.language === 'uz'
                ? 'Film topilmadi yoki katalogdan oʻchirilgan.'
                : 'Фильм не найден или удалён из каталога.',
            reply_markup: { inline_keyboard: buildBackRow(user.language) },
          });
          return { status: 'movie_not_found' };
        }
        const isFav = user.favoriteMovieIds.includes(found.id);
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          ...formatMovieCard(found, user.language, isFav),
        });
        return { status: 'movie_shown' };
      }

      if (data.startsWith('fav_add:') || data.startsWith('fav_rem:')) {
        const isAdd = data.startsWith('fav_add:');
        const movieId = data.slice(8);
        const updatedUser = isAdd
          ? await deps.store.addFavorite(userId, movieId)
          : await deps.store.removeFavorite(userId, movieId);
        const note = isAdd
          ? user.language === 'uz'
            ? 'Saralanganlarga qoʻshildi.'
            : 'Добавлено в избранное.'
          : user.language === 'uz'
          ? 'Saralanganlardan oʻchirildi.'
          : 'Удалено из избранного.';
        await deps.telegramCall('sendMessage', {
          chat_id: chatId,
          text: note,
          reply_markup: {
            inline_keyboard: buildBackRow(updatedUser?.language || user.language, {
              text: user.language === 'uz' ? 'Saralanganlar' : 'Избранное',
              callback_data: 'menu_favorites',
            }),
          },
        });
        return { status: isAdd ? 'fav_added' : 'fav_removed' };
      }

      return { status: 'callback_unhandled' };
    }

    // 3. Message Handling
    const msg = update.message;
    if (!msg?.from) return { status: 'ignored_no_sender' };
    const chatId = msg.chat.id;
    const userId = msg.from.id;
    const rawText = (msg.text || '').trim();

    if (!rawText) {
      const { user } = await deps.store.upsertUserOnActivity({
        telegramUserId: userId,
        chatId,
        firstName: msg.from.first_name,
        lastName: msg.from.last_name,
        username: msg.from.username,
        languageCode: msg.from.language_code,
      });
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text:
          user.language === 'uz'
            ? 'Film kodini yoki nomini matn koʻrinishida yuboring.'
            : 'Отправьте код или название фильма текстовым сообщением.',
        reply_markup: buildMainMenuKeyboard(user.language, deps.appUrl),
      });
      return { status: 'non_text_prompted' };
    }

    const startParsed = parseStartCommand(rawText);
    const { user, isNew } = await deps.store.upsertUserOnActivity({
      telegramUserId: userId,
      chatId,
      firstName: msg.from.first_name,
      lastName: msg.from.last_name,
      username: msg.from.username,
      languageCode: msg.from.language_code,
      isStartCommand: startParsed.isStart,
      referralParam: startParsed.referralParam,
    });

    const cmd = normalizeCommand(rawText);

    // /start MUST ALWAYS respond immediately and never stay silent!
    if (startParsed.isStart) {
      deps.log('info', 'bot_start', {
        userId,
        isNew,
        hasLang: user.hasSelectedLanguage,
        startCount: user.startCount,
      });

      // First-time user: greet & ask for language preference
      if (!user.hasSelectedLanguage) {
        await sendLanguagePicker(deps, chatId, user.firstName, isNew);
        return { status: 'start_lang_prompt' };
      }

      // Returning user: check mandatory subscription; do NOT re-ask if already joined
      const sub = await checkUserSubscriptions(deps, userId);
      if (!sub.subscribedAll) {
        const prompt = buildSubscriptionPrompt(sub.missing, user.language);
        await deps.telegramCall('sendMessage', { chat_id: chatId, ...prompt });
        return { status: 'start_sub_required' };
      }

      await sendMainMenu(deps, chatId, user, isNew);
      return { status: 'start_menu_shown' };
    }

    // /lang always works regardless of subscription status
    if (cmd === '/lang') {
      await sendLanguagePicker(deps, chatId, user.firstName, false);
      return { status: 'cmd_lang' };
    }

    // Gate all catalog commands & searches behind real mandatory subscription check
    const sub = await checkUserSubscriptions(deps, userId);
    if (!sub.subscribedAll) {
      const prompt = buildSubscriptionPrompt(sub.missing, user.language);
      await deps.telegramCall('sendMessage', { chat_id: chatId, ...prompt });
      return { status: 'cmd_blocked_sub' };
    }

    if (cmd === '/search') {
      await sendSearchPrompt(deps, chatId, user.language);
      return { status: 'cmd_search' };
    }
    if (cmd === '/categories') {
      await sendCategoriesMenu(deps, chatId, user.language);
      return { status: 'cmd_categories' };
    }
    if (cmd === '/top') {
      await sendTopMoviesMenu(deps, chatId, user.language);
      return { status: 'cmd_top' };
    }
    if (cmd === '/favorites') {
      await sendFavoritesMenu(deps, chatId, user);
      return { status: 'cmd_favorites' };
    }
    if (cmd === '/profile') {
      await sendProfileMenu(deps, chatId, user);
      return { status: 'cmd_profile' };
    }
    if (cmd === '/premium') {
      await sendPremiumMenu(deps, chatId, user);
      return { status: 'cmd_premium' };
    }
    if (cmd === '/help') {
      await sendMainMenu(deps, chatId, user, false);
      return { status: 'cmd_help' };
    }

    // Unknown slash command fallback (never stay silent)
    if (rawText.startsWith('/')) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text:
          user.language === 'uz'
            ? "Noma'lum buyruq. Quyidagi menyudan foydalaning yoki film nomini yuboring."
            : 'Неизвестная команда. Используйте меню ниже или отправьте название фильма.',
        reply_markup: buildMainMenuKeyboard(user.language, deps.appUrl),
      });
      return { status: 'unknown_cmd' };
    }

    // Movie Search: exact code first, then partial title in UZ & RU
    await deps.store.incrementSearchCount(userId);
    const movies = await deps.loadMovies();
    const upper = rawText.toUpperCase();
    const byCode = movies.find((m) => m.code.toUpperCase() === upper);
    if (byCode) {
      const isFav = user.favoriteMovieIds.includes(byCode.id);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        ...formatMovieCard(byCode, user.language, isFav),
      });
      return { status: 'search_code_hit' };
    }

    const q = rawText.toLowerCase();
    const matches = movies
      .filter(
        (m) =>
          m.titleUz.toLowerCase().includes(q) ||
          m.titleRu.toLowerCase().includes(q)
      )
      .slice(0, 5);

    if (matches.length === 0) {
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        text:
          user.language === 'uz'
            ? `"${rawText}" bo'yicha film topilmadi. Boshqa nom yoki aniq kod yuboring.`
            : `По запросу «${rawText}» фильмы не найдены. Попробуйте другое название или точный код.`,
        reply_markup: { inline_keyboard: buildBackRow(user.language) },
      });
      return { status: 'search_empty' };
    }

    for (const m of matches) {
      const isFav = user.favoriteMovieIds.includes(m.id);
      await deps.telegramCall('sendMessage', {
        chat_id: chatId,
        ...formatMovieCard(m, user.language, isFav),
      });
    }
    return { status: 'search_title_hits' };
  } catch (err) {
    deps.log('error', 'update_handler_exception', {
      updateId: update.update_id,
      error: (err as Error).message,
    });
    // Guarantee user receives a helpful response instead of silence on unexpected error
    const fallbackChatId = update.message?.chat.id || update.callback_query?.message?.chat.id;
    if (fallbackChatId) {
      await deps
        .telegramCall('sendMessage', {
          chat_id: fallbackChatId,
          text: "Vaqtinchalik xatolik yuz berdi. /start buyrug'ini qayta yuboring.\nПроизошла временная ошибка. Попробуйте отправить /start снова.",
        })
        .catch(() => {});
    }
    return { status: 'error' };
  }
}
