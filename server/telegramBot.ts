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
  appUrl: string;
  botUsername: string;
  isAdminUser?: (telegramUserId: number) => boolean;
  telegramCall: <T = unknown>(method: string, body?: Record<string, unknown>) => Promise<TelegramCallResult<T>>;
  sendWelcomePhoto?: (
    chatId: number,
    caption: string,
    replyMarkup?: { inline_keyboard: InlineButton[][] }
  ) => Promise<TelegramCallResult>;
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
  missing: MissingMandatoryChannelResult[];
  checked: number;
  hasPendingRequest: boolean;
  configErrors: Array<{ channelId: string; error: string }>;
}> {
  const channels = await deps.loadMandatoryChannels();
  if (channels.length === 0) {
    return {
      subscribedAll: true,
      missing: [],
      checked: 0,
      hasPendingRequest: false,
      configErrors: [],
    };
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
      deps.log('warn', 'subscription_check_api_error', {
        channelId: ch.channelId,
        error: desc,
      });
      const isConfigErr =
        /chat not found|bot is not a member|member list is inaccessible|need administrator|forbidden/i.test(
          desc
        );
      if (isConfigErr) {
        configErrors.push({ channelId: ch.channelId, error: desc });
      }
      const isPending =
        typeof deps.store.hasPendingJoinRequest === 'function'
          ? await deps.store.hasPendingJoinRequest(ch.channelId, telegramUserId, ch.username)
          : false;
      if (isPending) {
        hasPendingRequest = true;
      }
      missing.push({
        ...ch,
        status: isPending ? 'pending_approval' : isConfigErr ? 'config_error' : 'not_subscribed',
      });
      continue;
    }

    const status = resp.result?.status;
    const isMember = status === 'member' || status === 'administrator' || status === 'creator';
    if (isMember) {
      if (typeof deps.store.clearJoinRequest === 'function') {
        await deps.store.clearJoinRequest(ch.channelId, telegramUserId, ch.username).catch(() => {});
      }
      continue;
    }

    // Never treat a pending join request as approved membership!
    const isPending =
      typeof deps.store.hasPendingJoinRequest === 'function'
        ? await deps.store.hasPendingJoinRequest(ch.channelId, telegramUserId, ch.username)
        : false;
    if (isPending) {
      hasPendingRequest = true;
    }
    missing.push({
      ...ch,
      status: isPending ? 'pending_approval' : 'not_subscribed',
    });
  }

  const subscribedAll = missing.length === 0;
  await deps.store.setSubscriptionStatus(telegramUserId, subscribedAll);
  return {
    subscribedAll,
    missing,
    checked: channels.length,
    hasPendingRequest,
    configErrors,
  };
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

export const FILMPLAYX_WELCOME_CAPTION_UZ = [
  '🎬 XUSH KELIBSIZ — FILMPLAYX!',
  '',
  '🍿 Sevimli filmlaringiz va seriallaringiz olamiga xush kelibsiz!',
  '',
  'FILMPLAYX orqali:',
  '🎥 Eng sara filmlar bilan tanishing.',
  '🔥 Top kinolarni kashf eting.',
  '⭐ Sevimli kinolaringizni saqlang.',
  '',
  'Barcha imkoniyatlar sodda va qulay tarzda tayyorlangan.',
  '',
  '👇 Kinolar olamiga kirish uchun quyidagi tugmani bosing!',
  '',
  'FILMPLAYX — Kino olami bir joyda.',
].join('\n');

export const FILMPLAYX_LAUNCH_BUTTON_UZ = '🎬 FILMLAR OLAMIGA KIRISH';
export const FILMPLAYX_ADMIN_BUTTON_UZ = '🔐 Admin panel';
export const FILMPLAYX_ADMIN_DENIED_UZ = '⛔ Sizda administrator huquqi yo‘q.';

export function isAdminCommand(text: string): boolean {
  return /^\/admin(?:@[a-zA-Z0-9_]+)?(?:\s|$)/i.test((text || '').trim());
}

export function buildAdminPanelUrl(appUrl: string): string {
  if (!appUrl || !isSafeHttpsUrl(appUrl)) return '';
  try {
    const u = new URL(appUrl.trim());
    u.searchParams.set('panel', 'admin');
    return u.toString();
  } catch {
    return '';
  }
}

function buildMiniAppLauncher(
  appUrl: string,
  options?: { isAdmin?: boolean; allowWebApp?: boolean }
): {
  text: string;
  reply_markup?: { inline_keyboard: InlineButton[][] };
} {
  const allowWebApp = options?.allowWebApp !== false;
  if (!appUrl || !isSafeHttpsUrl(appUrl)) {
    return {
      text: [
        FILMPLAYX_WELCOME_CAPTION_UZ,
        '',
        'Mini App havolasi tez orada faollashtiriladi (serverda HTTPS APP_URL sozlanishi kerak).',
      ].join('\n'),
    };
  }

  if (!allowWebApp) {
    return {
      text: FILMPLAYX_WELCOME_CAPTION_UZ,
    };
  }

  const rows: InlineButton[][] = [
    [
      {
        text: FILMPLAYX_LAUNCH_BUTTON_UZ,
        web_app: { url: appUrl },
      },
    ],
  ];

  if (options?.isAdmin) {
    const adminUrl = buildAdminPanelUrl(appUrl);
    if (adminUrl) {
      rows.push([
        {
          text: FILMPLAYX_ADMIN_BUTTON_UZ,
          web_app: { url: adminUrl },
        },
      ]);
    }
  }

  return {
    text: FILMPLAYX_WELCOME_CAPTION_UZ,
    reply_markup: {
      inline_keyboard: rows,
    },
  };
}

async function sendAdminLauncher(
  deps: BotDependencies,
  chatId: number,
  userId: number,
  chatType?: string
): Promise<'sent' | 'denied' | 'group_redirect' | 'missing_url' | 'failed'> {
  const isAdmin = Boolean(deps.isAdminUser?.(userId));
  if (!isAdmin) {
    const resp = await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: FILMPLAYX_ADMIN_DENIED_UZ,
    });
    deps.log('warn', 'bot_admin_denied', { userId, chatType: chatType || 'private', ok: resp.ok });
    return resp.ok ? 'denied' : 'failed';
  }

  const isPrivate = !chatType || chatType === 'private';
  if (!isPrivate) {
    const cleanBot = (deps.botUsername || '').replace(/^@/, '').trim();
    const deepLink = cleanBot ? `https://t.me/${cleanBot}?start=admin` : '';
    const resp = await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '🔐 Admin panel xavfsizlik sababli faqat bot bilan shaxsiy chatda ochiladi.',
        '',
        'Botga shaxsiy xabarda /admin buyrug‘ini yuboring.',
      ].join('\n'),
      ...(deepLink
        ? {
            reply_markup: {
              inline_keyboard: [[{ text: FILMPLAYX_ADMIN_BUTTON_UZ, url: deepLink }]],
            },
          }
        : {}),
    });
    deps.log('info', 'bot_admin_group_redirect', { userId, chatType, ok: resp.ok });
    return resp.ok ? 'group_redirect' : 'failed';
  }

  const adminUrl = buildAdminPanelUrl(deps.appUrl);
  if (!adminUrl) {
    const resp = await deps.telegramCall('sendMessage', {
      chat_id: chatId,
      text: [
        '🔐 FILMPLAYX — Admin panel',
        '',
        'Admin panel tugmasi ishlashi uchun serverda HTTPS APP_URL sozlanishi kerak.',
      ].join('\n'),
    });
    deps.log('warn', 'bot_admin_missing_app_url', { userId, ok: resp.ok });
    return resp.ok ? 'missing_url' : 'failed';
  }

  const resp = await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: [
      '🔐 FILMPLAYX — Admin panel',
      '',
      `Administrator tasdiqlandi (ID: ${userId}).`,
      'Filmlar, kategoriyalar, posterlar va majburiy kanallarni boshqarish uchun quyidagi tugmani bosing:',
    ].join('\n'),
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: FILMPLAYX_ADMIN_BUTTON_UZ,
            web_app: { url: adminUrl },
          },
        ],
        [
          {
            text: FILMPLAYX_LAUNCH_BUTTON_UZ,
            web_app: { url: deps.appUrl },
          },
        ],
      ],
    },
  });

  deps.log('info', 'bot_admin_panel_sent', { userId, ok: resp.ok, error: resp.ok ? undefined : resp.description });
  return resp.ok ? 'sent' : 'failed';
}

async function sendWelcomeLauncher(
  deps: BotDependencies,
  chatId: number,
  launcher: { text: string; reply_markup?: { inline_keyboard: InlineButton[][] } }
): Promise<'photo' | 'text' | 'failed'> {
  if (deps.sendWelcomePhoto) {
    const photoResp = await deps.sendWelcomePhoto(chatId, launcher.text, launcher.reply_markup);
    if (photoResp.ok) {
      return 'photo';
    }
    deps.log('warn', 'welcome_photo_fallback_to_text', {
      chatId,
      error: photoResp.description || 'sendPhoto failed',
    });
  }

  const msgResp = await deps.telegramCall('sendMessage', {
    chat_id: chatId,
    text: launcher.text,
    ...(launcher.reply_markup ? { reply_markup: launcher.reply_markup } : {}),
  });
  return msgResp.ok ? 'text' : 'failed';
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
    // 2. Track Telegram join requests (DO NOT auto-approve or grant movie access!)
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
      deps.log('info', 'chat_join_request_recorded', {
        channelId: String(jr.chat.id),
        userId: jr.from.id,
      });
      return { status: 'join_request_recorded' };
    }

    // 3. Clear pending join request once Telegram updates membership status
    if (update.chat_member) {
      const cm = update.chat_member;
      const memberStatus = cm.new_chat_member?.status;
      const memberUserId = cm.new_chat_member?.user?.id;
      if (
        memberUserId &&
        (memberStatus === 'member' ||
          memberStatus === 'administrator' ||
          memberStatus === 'creator' ||
          memberStatus === 'left' ||
          memberStatus === 'kicked')
      ) {
        if (typeof deps.store.clearJoinRequest === 'function') {
          await deps.store.clearJoinRequest(
            String(cm.chat.id),
            memberUserId,
            cm.chat.username
          );
        }
        deps.log('info', 'chat_member_updated', {
          channelId: String(cm.chat.id),
          userId: memberUserId,
          status: memberStatus,
        });
      }
      return { status: 'chat_member_processed' };
    }

    // 4. Callback query: handle admin check or reply with welcome launcher
    if (update.callback_query) {
      const cb = update.callback_query;
      const chatId = cb.message?.chat.id;
      const userId = cb.from.id;
      const cbData = (cb.data || '').trim();

      await deps.telegramCall('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
      if (!chatId) {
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

      if (cbData === 'open_admin') {
        const adminResult = await sendAdminLauncher(deps, chatId, userId, 'private');
        return { status: adminResult === 'denied' ? 'admin_denied' : 'admin_panel_shown' };
      }

      const isAdmin = Boolean(deps.isAdminUser?.(userId));
      const launcher = buildMiniAppLauncher(deps.appUrl, { isAdmin, allowWebApp: true });
      await sendWelcomeLauncher(deps, chatId, launcher);
      return { status: 'miniapp_launcher_shown' };
    }

    // 5. Message handling: verify /admin strictly on backend; /start and others send welcome launcher
    const msg = update.message;
    if (!msg?.from) return { status: 'ignored_no_sender' };

    const chatId = msg.chat.id;
    const chatType = msg.chat.type;
    const isPrivate = !chatType || chatType === 'private';
    const userId = msg.from.id;
    const rawText = (msg.text || '').trim();
    const isAdminCmd = isAdminCommand(rawText);
    const startParsed: { isStart: boolean; referralParam?: string } = rawText
      ? parseStartCommand(rawText)
      : { isStart: false };
    const isStartAdminLink =
      startParsed.isStart && (startParsed.referralParam || '').toLowerCase() === 'admin';

    const { user, isNew } = await deps.store.upsertUserOnActivity({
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
      const adminResult = await sendAdminLauncher(deps, chatId, userId, chatType);
      return { status: adminResult === 'denied' ? 'admin_denied' : 'admin_panel_shown' };
    }

    const isAdmin = Boolean(deps.isAdminUser?.(userId));
    if (isStartAdminLink && isAdmin) {
      await sendAdminLauncher(deps, chatId, userId, chatType);
      return { status: 'admin_panel_shown' };
    }

    const launcher = buildMiniAppLauncher(deps.appUrl, {
      isAdmin: isAdmin && isPrivate,
      allowWebApp: isPrivate,
    });
    const delivery = await sendWelcomeLauncher(deps, chatId, launcher);

    deps.log('info', startParsed.isStart ? 'bot_start_welcome_sent' : 'bot_message_redirected_to_miniapp', {
      userId,
      isNew,
      lang: user.language,
      isAdmin,
      chatType: chatType || 'private',
      delivery,
    });

    return { status: startParsed.isStart ? 'start_miniapp_shown' : 'redirected_to_miniapp' };
  } catch (err) {
    deps.log('error', 'update_handler_exception', {
      updateId: update.update_id,
      error: (err as Error).message,
    });
    const fallbackChatId = update.message?.chat.id || update.callback_query?.message?.chat.id;
    if (fallbackChatId) {
      const fallbackUserId = update.message?.from?.id || update.callback_query?.from.id || 0;
      const fallbackIsPrivate = !update.message?.chat.type || update.message.chat.type === 'private';
      const fallbackLauncher = buildMiniAppLauncher(deps.appUrl, {
        isAdmin: Boolean(fallbackUserId && deps.isAdminUser?.(fallbackUserId)) && fallbackIsPrivate,
        allowWebApp: fallbackIsPrivate,
      });
      await sendWelcomeLauncher(deps, fallbackChatId, fallbackLauncher).catch(() => {});
    }
    return { status: 'error' };
  }
}
