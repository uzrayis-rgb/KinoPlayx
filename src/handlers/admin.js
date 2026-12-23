import { Markup } from 'telegraf';
import { config, logger } from '../config.js';
import { t, escapeHtml } from '../middleware/language.js';
import { isAdmin, isRootAdmin, requireAdmin } from '../middleware/admin.js';
import {
  upsertUser,
  getSession,
  setSession,
  clearSession,
  getGlobalStats,
  getRecentUserActivity,
  listUsersPaginated,
  getUserByTelegramId,
  activatePremium,
  deactivatePremium,
  isUserPremiumActive,
  getAllSettings,
  setSetting,
  listAdmins,
  addAdmin,
  removeAdmin,
  listBroadcastTargets,
  recordAdvertisement,
  exportDatabaseSnapshot,
} from '../services/userService.js';
import {
  createMovie,
  updateMovie,
  deleteMovie,
  getMovieById,
  listMoviesPaginated,
  addMoviePart,
  removeMoviePart,
  listCategories,
  createCategory,
  deleteCategory,
  getMovieStats,
} from '../services/movieService.js';
import {
  detectAndInspectChannel,
  saveChannel,
  updateChannel,
  toggleChannel,
  deleteChannel,
  listChannels,
  getChannelById,
} from '../services/channelService.js';
import { prisma } from '../database.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fmtDate(d) {
  if (!d) return '—';
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return '—';
  }
}

export function buildAdminMainKeyboard(lang = 'uz', root = false) {
  const rows = [
    [
      Markup.button.callback(t(lang, 'admin_btn_add_movie'), 'adm:m:add'),
      Markup.button.callback(t(lang, 'admin_btn_movies'), 'adm:m:list:1'),
    ],
    [
      Markup.button.callback(t(lang, 'admin_btn_categories'), 'adm:cat:list'),
      Markup.button.callback(t(lang, 'admin_btn_channels'), 'adm:ch:list'),
    ],
    [
      Markup.button.callback(t(lang, 'admin_btn_users'), 'adm:u:list:1'),
      Markup.button.callback(t(lang, 'admin_btn_stats'), 'adm:stats'),
    ],
    [
      Markup.button.callback(t(lang, 'admin_btn_ads'), 'adm:ads:start'),
      Markup.button.callback(t(lang, 'admin_btn_premium'), 'adm:prem:menu'),
    ],
    [
      Markup.button.callback(t(lang, 'admin_btn_export'), 'adm:export'),
      Markup.button.callback(t(lang, 'admin_btn_settings'), 'adm:set:list'),
    ],
  ];
  if (root) {
    rows.push([Markup.button.callback(t(lang, 'admin_btn_admins'), 'adm:adm:list')]);
  }
  rows.push([Markup.button.callback(t(lang, 'btn_back_menu'), 'nav:main')]);
  return Markup.inlineKeyboard(rows);
}

function cancelKb(lang = 'uz') {
  return Markup.inlineKeyboard([[Markup.button.callback(t(lang, 'btn_cancel'), 'adm:cancel')]]);
}

function backHomeKb(lang = 'uz', backAction = 'adm:home') {
  return Markup.inlineKeyboard([[Markup.button.callback(t(lang, 'btn_back'), backAction)]]);
}

export async function sendAdminPanel(ctx) {
  const lang = ctx.state?.lang || 'uz';
  const tgId = ctx.from?.id;
  if (!(await isAdmin(tgId))) {
    const msg = t(lang, 'admin_denied');
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery(msg, { show_alert: true }).catch(() => {});
    } else {
      await ctx.reply(msg).catch(() => {});
    }
    logger('warn', 'admin_panel_denied', { telegramId: String(tgId || '') });
    return;
  }

  const root = isRootAdmin(tgId);
  const text = `${t(lang, 'admin_title')}\n\n${
    lang === 'ru'
      ? 'Выберите нужный раздел управления:'
      : "Kerakli boshqaruv bo'limini tanlang:"
  }`;
  const kb = buildAdminMainKeyboard(lang, root);

  if (ctx.callbackQuery) {
    await ctx.editMessageText(text, { parse_mode: 'HTML', ...kb }).catch(async () => {
      await ctx.reply(text, { parse_mode: 'HTML', ...kb }).catch(() => {});
    });
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', ...kb }).catch(() => {});
  }
}

export function registerAdminHandlers(bot) {
  // Entry points: /admin command and reply keyboard button
  bot.command('admin', async (ctx) => {
    const user = await upsertUser(ctx.from);
    ctx.state.dbUser = user;
    ctx.state.lang = user.language === 'ru' ? 'ru' : 'uz';
    await clearSession(user.id);
    await sendAdminPanel(ctx);
  });

  bot.hears([t('uz', 'btn_admin_panel'), t('ru', 'btn_admin_panel')], async (ctx) => {
    const user = await upsertUser(ctx.from);
    ctx.state.dbUser = user;
    ctx.state.lang = user.language === 'ru' ? 'ru' : 'uz';
    await clearSession(user.id);
    await sendAdminPanel(ctx);
  });

  bot.action('adm:home', requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    if (ctx.state?.dbUser?.id) await clearSession(ctx.state.dbUser.id);
    await sendAdminPanel(ctx);
  });

  bot.action('adm:cancel', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery(t(lang, 'cancelled')).catch(() => {});
    if (ctx.state?.dbUser?.id) await clearSession(ctx.state.dbUser.id);
    await sendAdminPanel(ctx);
  });

  // =========================================================================
  // 1. ADD MOVIE WIZARD
  // =========================================================================
  bot.action('adm:m:add', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    ctx.state.dbUser = user;
    await setSession(user.id, 'add_movie', 'title', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '🎬 <b>Добавление фильма (1/9)</b>\n\nОтправьте название фильма:'
          : '🎬 <b>Kino qo‘shish (1/9)</b>\n\nKino nomini yuboring:',
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(async () => {
        await ctx.reply(
          lang === 'ru' ? 'Отправьте название фильма:' : 'Kino nomini yuboring:',
          cancelKb(lang)
        );
      });
  });

  bot.action(/^adm:am:cat:(\d+|skip)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    const session = await getSession(user.id);
    if (!session || session.flow !== 'add_movie') {
      await ctx.reply(t(lang, 'session_expired')).catch(() => {});
      return;
    }
    const rawCat = ctx.match[1];
    const data = { ...(session.data || {}) };
    if (rawCat !== 'skip') {
      data.categoryId = Number(rawCat);
      const cat = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (cat) data.genre = lang === 'ru' ? cat.nameRu : cat.nameUz;
    }
    await setSession(user.id, 'add_movie', 'language', data);
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '🌐 <b>Язык озвучки (5/9)</b>\n\nНапример: Русский, O‘zbekcha, English'
          : "🌐 <b>Kino tili (5/9)</b>\n\nMasalan: O'zbekcha, Ruscha, Inglizcha",
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(() => {});
  });

  bot.action(/^adm:am:prem:(0|1)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    const session = await getSession(user.id);
    if (!session || session.flow !== 'add_movie') {
      await ctx.reply(t(lang, 'session_expired')).catch(() => {});
      return;
    }
    const data = { ...(session.data || {}), isPremiumOnly: ctx.match[1] === '1' };
    await setSession(user.id, 'add_movie', 'confirm', data);
    await sendAddMoviePreview(ctx, data, lang);
  });

  bot.action('adm:am:save', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    const session = await getSession(user.id);
    if (!session || session.flow !== 'add_movie') {
      await ctx.reply(t(lang, 'session_expired')).catch(() => {});
      return;
    }
    try {
      const created = await createMovie({
        ...session.data,
        createdByTgId: ctx.from.id,
      });
      await clearSession(user.id);
      await ctx
        .editMessageText(
          lang === 'ru'
            ? `✅ Фильм успешно сохранён!\n\n🎬 <b>${escapeHtml(created.title)}</b>\n🔢 Код: <code>${escapeHtml(created.code)}</code>`
            : `✅ Kino muvaffaqiyatli saqlandi!\n\n🎬 <b>${escapeHtml(created.title)}</b>\n🔢 Kod: <code>${escapeHtml(created.code)}</code>`,
          {
            parse_mode: 'HTML',
            ...Markup.inlineKeyboard([
              [Markup.button.callback(lang === 'ru' ? '🎞 Добавить часть' : '🎞 Qism qo‘shish', `adm:mp:add:${created.id}`)],
              [Markup.button.callback(t(lang, 'admin_btn_movies'), 'adm:m:list:1')],
              [Markup.button.callback(t(lang, 'btn_back'), 'adm:home')],
            ]),
          }
        )
        .catch(() => {});
    } catch (err) {
      const msg = String(err.message || '');
      if (msg.startsWith('DUPLICATE_CODE:')) {
        const dup = msg.split(':')[1];
        await ctx.reply(
          lang === 'ru'
            ? `⚠️ Код <code>${escapeHtml(dup)}</code> уже существует. Укажите другой.`
            : `⚠️ <code>${escapeHtml(dup)}</code> kodi allaqachon mavjud. Boshqa kod kiriting.`,
          { parse_mode: 'HTML' }
        );
      } else {
        logger('error', 'admin_add_movie_failed', { error: err.message });
        await ctx.reply(t(lang, 'db_error')).catch(() => {});
      }
    }
  });

  // =========================================================================
  // 2. MOVIES LIST, EDIT, PARTS, DELETE
  // =========================================================================
  async function showAdminMovies(ctx, page = 1) {
    const lang = ctx.state?.lang || 'uz';
    const result = await listMoviesPaginated({ page, pageSize: 8, includeUnpublished: true });
    const rows = result.items.map((m) => [
      Markup.button.callback(
        `${m.isPublished ? '🟢' : '🔴'}${m.isPremiumOnly ? '👑' : ''} ${m.title.slice(0, 28)} (${m.code})`,
        `adm:m:view:${m.id}`
      ),
    ]);

    const nav = [];
    if (result.page > 1) nav.push(Markup.button.callback(t(lang, 'btn_prev'), `adm:m:list:${result.page - 1}`));
    if (result.page < result.totalPages) nav.push(Markup.button.callback(t(lang, 'btn_next'), `adm:m:list:${result.page + 1}`));
    if (nav.length > 0) rows.push(nav);

    rows.push([Markup.button.callback(t(lang, 'admin_btn_add_movie'), 'adm:m:add')]);
    rows.push([Markup.button.callback(t(lang, 'btn_back'), 'adm:home')]);

    const text =
      lang === 'ru'
        ? `📚 <b>Управление фильмами</b> (${result.total}) — стр. ${result.page}/${result.totalPages}`
        : `📚 <b>Kinolar boshqaruvi</b> (${result.total}) — ${result.page}/${result.totalPages}-sahifa`;

    await ctx
      .editMessageText(text, { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) })
      .catch(async () => {
        await ctx.reply(text, { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) }).catch(() => {});
      });
  }

  bot.action(/^adm:m:list:(\d+)$/, requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showAdminMovies(ctx, Number(ctx.match[1]));
  });

  async function showAdminMovieDetail(ctx, movieId) {
    const lang = ctx.state?.lang || 'uz';
    const movie = await getMovieById(movieId, { includeUnpublished: true });
    if (!movie) {
      await ctx.editMessageText(t(lang, 'movie_not_found'), backHomeKb(lang, 'adm:m:list:1')).catch(() => {});
      return;
    }

    const lines = [
      `🎬 <b>${escapeHtml(movie.title)}</b>`,
      `🔢 ${lang === 'ru' ? 'Код' : 'Kod'}: <code>${escapeHtml(movie.code)}</code>`,
      `📅 ${lang === 'ru' ? 'Год' : 'Yil'}: <b>${movie.year}</b>`,
      `🌐 ${lang === 'ru' ? 'Язык' : 'Til'}: <b>${escapeHtml(movie.language)}</b>`,
      `🎞 ${lang === 'ru' ? 'Качество' : 'Sifat'}: <b>${escapeHtml(movie.quality)}</b>`,
      `👁 ${lang === 'ru' ? 'Просмотры' : "Ko'rishlar"}: <b>${movie.viewsCount}</b> | ⭐️ <b>${movie.averageRating || 0}</b>`,
      `📦 ${lang === 'ru' ? 'Видео' : 'Video'}: <b>${movie.videoFileId ? '✅' : '❌'}</b> | ${
        lang === 'ru' ? 'Постер' : 'Poster'
      }: <b>${movie.posterFileId ? '✅' : '❌'}</b> | ${lang === 'ru' ? 'Части' : 'Qismlar'}: <b>${movie.parts.length}</b>`,
      `👑 Premium: <b>${movie.isPremiumOnly ? '✅' : '❌'}</b> | ${lang === 'ru' ? 'Опубл.' : 'Chop et.'}: <b>${movie.isPublished ? '✅' : '❌'}</b>`,
    ];

    const kb = Markup.inlineKeyboard([
      [
        Markup.button.callback(lang === 'ru' ? '✏️ Название' : '✏️ Nom', `adm:me:${movie.id}:title`),
        Markup.button.callback(lang === 'ru' ? '📝 Описание' : '📝 Tavsif', `adm:me:${movie.id}:description`),
      ],
      [
        Markup.button.callback(lang === 'ru' ? '📅 Год' : '📅 Yil', `adm:me:${movie.id}:year`),
        Markup.button.callback(lang === 'ru' ? '🎞 Качество' : '🎞 Sifat', `adm:me:${movie.id}:quality`),
      ],
      [
        Markup.button.callback(lang === 'ru' ? '🌐 Язык' : '🌐 Til', `adm:me:${movie.id}:language`),
        Markup.button.callback(lang === 'ru' ? '🔢 Код' : '🔢 Kod', `adm:me:${movie.id}:code`),
      ],
      [
        Markup.button.callback(lang === 'ru' ? '🖼 Постер' : '🖼 Poster', `adm:me:${movie.id}:poster`),
        Markup.button.callback(lang === 'ru' ? '🎥 Видео' : '🎥 Video', `adm:me:${movie.id}:video`),
      ],
      [
        Markup.button.callback(
          movie.isPremiumOnly ? '👑 Premium: ON' : '👑 Premium: OFF',
          `adm:mt:prem:${movie.id}`
        ),
        Markup.button.callback(
          movie.isPublished ? '🟢 Published' : '🔴 Hidden',
          `adm:mt:pub:${movie.id}`
        ),
      ],
      [
        Markup.button.callback(
          `🎞 ${lang === 'ru' ? 'Части' : 'Qismlar'} (${movie.parts.length})`,
          `adm:mp:list:${movie.id}`
        ),
        Markup.button.callback(lang === 'ru' ? '🗑 Удалить' : "🗑 O'chirish", `adm:m:delc:${movie.id}`),
      ],
      [Markup.button.callback(t(lang, 'btn_back'), 'adm:m:list:1')],
    ]);

    await ctx.editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(async () => {
      await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(() => {});
    });
  }

  bot.action(/^adm:m:view:(\d+)$/, requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showAdminMovieDetail(ctx, Number(ctx.match[1]));
  });

  bot.action(/^adm:mt:(prem|pub):(\d+)$/, requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    const field = ctx.match[1];
    const movieId = Number(ctx.match[2]);
    const movie = await getMovieById(movieId, { includeUnpublished: true });
    if (!movie) return;
    await updateMovie(
      movieId,
      field === 'prem'
        ? { isPremiumOnly: !movie.isPremiumOnly }
        : { isPublished: !movie.isPublished }
    );
    await showAdminMovieDetail(ctx, movieId);
  });

  bot.action(/^adm:me:(\d+):([a-z]+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    const field = ctx.match[2];
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'edit_movie', field, { movieId });

    const prompts = {
      title: lang === 'ru' ? 'Отправьте новое название:' : 'Yangi kino nomini yuboring:',
      description: lang === 'ru' ? 'Отправьте новое описание:' : 'Yangi tavsifni yuboring:',
      year: lang === 'ru' ? 'Отправьте новый год (например 2024):' : 'Yangi yilni yuboring (masalan 2024):',
      quality: lang === 'ru' ? 'Отправьте качество (HD / FullHD / 4K):' : 'Sifatni yuboring (HD / FullHD / 4K):',
      language: lang === 'ru' ? 'Отправьте язык озвучки:' : 'Kino tilini yuboring:',
      code: lang === 'ru' ? 'Отправьте новый уникальный код:' : 'Yangi unikal kodni yuboring:',
      poster: lang === 'ru' ? 'Отправьте новое фото постера:' : 'Yangi poster rasmini yuboring:',
      video: lang === 'ru' ? 'Отправьте новое видео:' : 'Yangi video faylni yuboring:',
    };

    await ctx
      .editMessageText(`✏️ ${prompts[field] || field}`, { parse_mode: 'HTML', ...cancelKb(lang) })
      .catch(async () => {
        await ctx.reply(`✏️ ${prompts[field] || field}`, cancelKb(lang));
      });
  });

  bot.action(/^adm:m:delc:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    await ctx.answerCbQuery().catch(() => {});
    await ctx
      .editMessageText(
        lang === 'ru' ? '⚠️ Точно удалить этот фильм?' : "⚠️ Ushbu kinoni rostdan o'chirmoqchimisiz?",
        Markup.inlineKeyboard([
          [
            Markup.button.callback(lang === 'ru' ? '🗑 Да, удалить' : "🗑 Ha, o'chirish", `adm:m:del:${movieId}`),
            Markup.button.callback(t(lang, 'btn_cancel'), `adm:m:view:${movieId}`),
          ],
        ])
      )
      .catch(() => {});
  });

  bot.action(/^adm:m:del:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    await deleteMovie(movieId);
    await ctx.answerCbQuery(lang === 'ru' ? 'Удалено' : "O'chirildi").catch(() => {});
    await showAdminMovies(ctx, 1);
  });

  // Movie parts management
  bot.action(/^adm:mp:list:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    await ctx.answerCbQuery().catch(() => {});
    const movie = await getMovieById(movieId, { includeUnpublished: true });
    if (!movie) return;

    const rows = movie.parts.map((p) => [
      Markup.button.callback(
        `🗑 ${p.partNumber}-${t(lang, 'movie_part_label')}${p.title ? ` (${p.title.slice(0, 14)})` : ''}`,
        `adm:mp:del:${movieId}:${p.id}`
      ),
    ]);
    rows.push([
      Markup.button.callback(lang === 'ru' ? '➕ Добавить часть' : "➕ Qism qo'shish", `adm:mp:add:${movieId}`),
    ]);
    rows.push([Markup.button.callback(t(lang, 'btn_back'), `adm:m:view:${movieId}`)]);

    await ctx
      .editMessageText(
        `🎞 <b>${escapeHtml(movie.title)}</b> — ${lang === 'ru' ? 'части фильма' : 'kino qismlari'} (${movie.parts.length})`,
        { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) }
      )
      .catch(() => {});
  });

  bot.action(/^adm:mp:add:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'add_part', 'video', { movieId });
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '🎞 Отправьте видео следующей части (можно указать название в подписи к видео):'
          : "🎞 Keyingi qism videosini yuboring (xohlasangiz izohda qism nomini yozing):",
        cancelKb(lang)
      )
      .catch(() => {});
  });

  bot.action(/^adm:mp:del:(\d+):(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    const partId = Number(ctx.match[2]);
    await removeMoviePart(partId);
    await ctx.answerCbQuery(lang === 'ru' ? 'Часть удалена' : "Qism o'chirildi").catch(() => {});
    const movie = await getMovieById(movieId, { includeUnpublished: true });
    if (!movie) return;
    await showAdminMovieDetail(ctx, movieId);
  });

  // =========================================================================
  // 3. CATEGORIES MANAGEMENT
  // =========================================================================
  async function showCategories(ctx) {
    const lang = ctx.state?.lang || 'uz';
    const cats = await listCategories();
    const rows = cats.map((c) => [
      Markup.button.callback(
        `🗑 ${lang === 'ru' ? c.nameRu : c.nameUz} (${c._count?.movies || 0})`,
        `adm:cat:del:${c.id}`
      ),
    ]);
    rows.push([
      Markup.button.callback(lang === 'ru' ? '➕ Добавить категорию' : "➕ Kategoriya qo'shish", 'adm:cat:add'),
    ]);
    rows.push([Markup.button.callback(t(lang, 'btn_back'), 'adm:home')]);

    await ctx
      .editMessageText(
        `📂 <b>${lang === 'ru' ? 'Категории' : 'Kategoriyalar'}</b> (${cats.length})\n<i>${
          lang === 'ru' ? 'Нажмите на категорию для удаления.' : "O'chirish uchun kategoriyani bosing."
        }</i>`,
        { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) }
      )
      .catch(async () => {
        await ctx.reply(
          `📂 ${lang === 'ru' ? 'Категории' : 'Kategoriyalar'} (${cats.length})`,
          Markup.inlineKeyboard(rows)
        );
      });
  }

  bot.action('adm:cat:list', requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showCategories(ctx);
  });

  bot.action('adm:cat:add', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'add_category', 'name', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '📂 Отправьте название категории в формате:\n<code>O‘zbekcha | Русский</code>\nНапример: <code>Anime | Аниме</code>'
          : "📂 Kategoriya nomini quyidagi formatda yuboring:\n<code>O'zbekcha | Русский</code>\nMasalan: <code>Anime | Аниме</code>",
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(() => {});
  });

  bot.action(/^adm:cat:del:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await deleteCategory(Number(ctx.match[1]));
    await ctx.answerCbQuery(lang === 'ru' ? 'Удалено' : "O'chirildi").catch(() => {});
    await showCategories(ctx);
  });

  // =========================================================================
  // 4. MANDATORY CHANNELS MANAGEMENT (AUTO-DETECT + REAL API CHECK)
  // =========================================================================
  async function showChannels(ctx) {
    const lang = ctx.state?.lang || 'uz';
    const channels = await listChannels();
    const lines = [`📢 <b>${lang === 'ru' ? 'Обязательные каналы' : 'Majburiy kanallar'}</b> (${channels.length})`, ''];
    const rows = [];

    if (channels.length === 0) {
      lines.push(lang === 'ru' ? 'Каналы ещё не добавлены.' : "Hozircha kanallar qo'shilmagan.");
    } else {
      channels.forEach((ch, idx) => {
        lines.push(
          `${idx + 1}. ${ch.isActive ? '🟢' : '🔴'} <b>${escapeHtml(ch.title)}</b> [${ch.type}] | ${
            ch.botIsAdmin ? '🤖 Admin' : '⚠️ Not admin'
          }`
        );
        rows.push([
          Markup.button.callback(
            `${ch.isActive ? '🟢' : '🔴'} ${ch.title.slice(0, 26)}`,
            `adm:ch:view:${ch.id}`
          ),
        ]);
      });
    }

    rows.push([
      Markup.button.callback(lang === 'ru' ? '➕ Добавить канал' : "➕ Kanal qo'shish", 'adm:ch:add'),
    ]);
    rows.push([Markup.button.callback(t(lang, 'btn_back'), 'adm:home')]);

    await ctx
      .editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) })
      .catch(async () => {
        await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) }).catch(() => {});
      });
  }

  bot.action('adm:ch:list', requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showChannels(ctx);
  });

  bot.action('adm:ch:add', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'add_channel', 'input', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '📢 <b>Добавление канала</b>\n\nСначала добавьте бота администратором в канал/группу.\nЗатем отправьте:\n• <code>@username</code>\n• <code>https://t.me/username</code>\n• ID канала (например <code>-1001234567890</code>)\n• или пригласительную ссылку <code>https://t.me/+...</code>'
          : "📢 <b>Kanal qo'shish</b>\n\nAvval botni kanal/guruhga administrator qilib qo'shing.\nSo'ngra quyidagilardan birini yuboring:\n• <code>@username</code>\n• <code>https://t.me/username</code>\n• Kanal ID (masalan <code>-1001234567890</code>)\n• yoki taklif havolasi <code>https://t.me/+...</code>",
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(() => {});
  });

  bot.action(/^adm:ch:view:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const chId = Number(ctx.match[1]);
    await ctx.answerCbQuery().catch(() => {});
    const ch = await getChannelById(chId);
    if (!ch) {
      await showChannels(ctx);
      return;
    }

    const lines = [
      `📢 <b>${escapeHtml(ch.title)}</b>`,
      `🆔 ID: <code>${escapeHtml(ch.telegramId)}</code>`,
      `🔗 ${lang === 'ru' ? 'Ссылка' : 'Havola'}: ${escapeHtml(ch.inviteLink || '—')}`,
      `📂 ${lang === 'ru' ? 'Тип' : 'Turi'}: <b>${ch.type}</b>`,
      `🤖 ${lang === 'ru' ? 'Бот админ' : 'Bot admin'}: <b>${ch.botIsAdmin ? '✅' : '❌'}</b>`,
      `👥 ${lang === 'ru' ? 'Участников' : "A'zolar"}: <b>${ch.memberCount ?? '—'}</b>`,
      `📌 ${lang === 'ru' ? 'Статус' : 'Holat'}: <b>${ch.isActive ? '🟢 Active' : '🔴 Inactive'}</b>`,
      `🔎 ${lang === 'ru' ? 'Проверка' : 'Tekshiruv'}: <b>${escapeHtml(ch.lastCheckStatus || '—')}</b>`,
    ];

    const kb = Markup.inlineKeyboard([
      [
        Markup.button.callback(lang === 'ru' ? '🔄 Проверить' : '🔄 Tekshirish', `adm:ch:chk:${ch.id}`),
        Markup.button.callback(ch.isActive ? '⏸ Off' : '▶️ On', `adm:ch:tog:${ch.id}`),
      ],
      [
        Markup.button.callback(
          ch.type === 'join_request' ? 'Тип: join_request' : 'Req mode',
          `adm:ch:req:${ch.id}`
        ),
        Markup.button.callback(lang === 'ru' ? '🗑 Удалить' : "🗑 O'chirish", `adm:ch:del:${ch.id}`),
      ],
      [Markup.button.callback(t(lang, 'btn_back'), 'adm:ch:list')],
    ]);

    await ctx.editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(() => {});
  });

  bot.action(/^adm:ch:chk:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const ch = await getChannelById(Number(ctx.match[1]));
    if (!ch) return;
    const inspect = await detectAndInspectChannel(ctx.telegram, ch.telegramId, {
      forcedType: ch.type === 'join_request' ? 'join_request' : null,
      fallbackInviteLink: ch.inviteLink,
    });

    if (!inspect.ok) {
      await updateChannel(ch.id, {
        botIsAdmin: false,
        lastCheckStatus: `error:${inspect.message.slice(0, 60)}`,
        lastCheckedAt: new Date(),
      });
      await ctx
        .answerCbQuery(`⚠️ ${inspect.message.slice(0, 150)}`, { show_alert: true })
        .catch(() => {});
    } else {
      await updateChannel(ch.id, inspect.channel);
      await ctx
        .answerCbQuery(
          inspect.channel.botIsAdmin
            ? lang === 'ru'
              ? '✅ Канал доступен, бот — администратор.'
              : '✅ Kanal ishlayapti, bot — administrator.'
            : lang === 'ru'
            ? '⚠️ Канал найден, но бот НЕ администратор!'
            : '⚠️ Kanal topildi, lekin bot administrator EMAS!',
          { show_alert: true }
        )
        .catch(() => {});
    }
    // Re-render detail
    const updated = await getChannelById(ch.id);
    if (updated) {
      ctx.match = [ctx.match[0], String(ch.id)];
      const lines = [
        `📢 <b>${escapeHtml(updated.title)}</b>`,
        `🆔 ID: <code>${escapeHtml(updated.telegramId)}</code>`,
        `🔗 ${lang === 'ru' ? 'Ссылка' : 'Havola'}: ${escapeHtml(updated.inviteLink || '—')}`,
        `📂 ${lang === 'ru' ? 'Тип' : 'Turi'}: <b>${updated.type}</b>`,
        `🤖 ${lang === 'ru' ? 'Бот админ' : 'Bot admin'}: <b>${updated.botIsAdmin ? '✅' : '❌'}</b>`,
        `👥 ${lang === 'ru' ? 'Участников' : "A'zolar"}: <b>${updated.memberCount ?? '—'}</b>`,
        `📌 ${lang === 'ru' ? 'Статус' : 'Holat'}: <b>${updated.isActive ? '🟢 Active' : '🔴 Inactive'}</b>`,
        `🔎 ${lang === 'ru' ? 'Проверка' : 'Tekshiruv'}: <b>${escapeHtml(updated.lastCheckStatus || '—')}</b>`,
      ];
      await ctx
        .editMessageText(lines.join('\n'), {
          parse_mode: 'HTML',
          ...Markup.inlineKeyboard([
            [
              Markup.button.callback(lang === 'ru' ? '🔄 Проверить' : '🔄 Tekshirish', `adm:ch:chk:${updated.id}`),
              Markup.button.callback(updated.isActive ? '⏸ Off' : '▶️ On', `adm:ch:tog:${updated.id}`),
            ],
            [
              Markup.button.callback(
                updated.type === 'join_request' ? 'join_request ✓' : 'Req mode',
                `adm:ch:req:${updated.id}`
              ),
              Markup.button.callback(lang === 'ru' ? '🗑 Удалить' : "🗑 O'chirish", `adm:ch:del:${updated.id}`),
            ],
            [Markup.button.callback(t(lang, 'btn_back'), 'adm:ch:list')],
          ]),
        })
        .catch(() => {});
    }
  });

  bot.action(/^adm:ch:tog:(\d+)$/, requireAdmin, async (ctx) => {
    await toggleChannel(Number(ctx.match[1]));
    await ctx.answerCbQuery('✅').catch(() => {});
    await showChannels(ctx);
  });

  bot.action(/^adm:ch:req:(\d+)$/, requireAdmin, async (ctx) => {
    const ch = await getChannelById(Number(ctx.match[1]));
    if (!ch) return;
    const nextType = ch.type === 'join_request' ? (ch.username ? 'public' : 'private') : 'join_request';
    await updateChannel(ch.id, { type: nextType });
    await ctx.answerCbQuery(`→ ${nextType}`).catch(() => {});
    await showChannels(ctx);
  });

  bot.action(/^adm:ch:del:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await deleteChannel(Number(ctx.match[1]));
    await ctx.answerCbQuery(lang === 'ru' ? 'Удалено' : "O'chirildi").catch(() => {});
    await showChannels(ctx);
  });

  // =========================================================================
  // 5. USERS & ACTIVITY
  // =========================================================================
  async function showUsers(ctx, page = 1) {
    const lang = ctx.state?.lang || 'uz';
    const res = await listUsersPaginated({ page, pageSize: 10 });
    const lines = [
      `👥 <b>${lang === 'ru' ? 'Пользователи' : 'Foydalanuvchilar'}</b> (${res.total}) — ${res.page}/${res.totalPages}`,
      '',
    ];
    for (const u of res.items) {
      const name = escapeHtml([u.firstName, u.lastName].filter(Boolean).join(' ') || 'User');
      const uname = u.username ? ` @${escapeHtml(u.username)}` : '';
      const prem = isUserPremiumActive(u) ? '👑 ' : '';
      lines.push(`• ${prem}<b>${name}</b>${uname} | <code>${u.telegramId.toString()}</code> [${u.language}]`);
    }

    const nav = [];
    if (res.page > 1) nav.push(Markup.button.callback(t(lang, 'btn_prev'), `adm:u:list:${res.page - 1}`));
    if (res.page < res.totalPages) nav.push(Markup.button.callback(t(lang, 'btn_next'), `adm:u:list:${res.page + 1}`));
    const rows = [];
    if (nav.length > 0) rows.push(nav);
    rows.push([Markup.button.callback(lang === 'ru' ? '📈 Активность' : '📈 Faollik', 'adm:u:act')]);
    rows.push([Markup.button.callback(t(lang, 'btn_back'), 'adm:home')]);

    await ctx
      .editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) })
      .catch(() => {});
  }

  bot.action(/^adm:u:list:(\d+)$/, requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showUsers(ctx, Number(ctx.match[1]));
  });

  bot.action('adm:u:act', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const recent = await getRecentUserActivity(10);
    const lines = [
      `📈 <b>${lang === 'ru' ? 'Последняя активность' : "So'nggi faollik"}</b>`,
      '',
    ];
    recent.forEach((u, i) => {
      lines.push(
        `${i + 1}. <b>${escapeHtml(u.firstName || 'User')}</b> (<code>${u.telegramId.toString()}</code>) — ${u.totalRequests} req | ${fmtDate(u.lastActiveAt)}`
      );
    });
    await ctx
      .editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:u:list:1') })
      .catch(() => {});
  });

  // =========================================================================
  // 6. STATISTICS
  // =========================================================================
  bot.action('adm:stats', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const [g, m] = await Promise.all([getGlobalStats(), getMovieStats()]);

    const lines = [
      `📊 <b>${lang === 'ru' ? 'Статистика PLAYX KINO' : 'PLAYX KINO statistikasi'}</b>`,
      '',
      `👥 ${lang === 'ru' ? 'Всего пользователей' : 'Jami foydalanuvchilar'}: <b>${g.totalUsers}</b>`,
      `🆕 ${lang === 'ru' ? 'Новых за 24ч' : '24 soatda yangi'}: <b>${g.newUsers24h}</b>`,
      `⚡️ ${lang === 'ru' ? 'Активных 24ч / 7д' : 'Faol 24s / 7k'}: <b>${g.active24h} / ${g.active7d}</b>`,
      `👑 Premium: <b>${g.premiumUsers}</b>`,
      `🤝 ${lang === 'ru' ? 'Рефералов' : 'Referallar'}: <b>${g.totalReferrals}</b>`,
      '',
      `🎬 ${lang === 'ru' ? 'Фильмов' : 'Kinolar'}: <b>${m.total}</b> (${m.published} pub, ${m.premiumOnly} 👑)`,
      `👁 ${lang === 'ru' ? 'Всего просмотров' : "Jami ko'rishlar"}: <b>${m.totalViews}</b>`,
      `⭐ ${lang === 'ru' ? 'Избранных' : 'Sevimlilar'}: <b>${g.totalFavorites}</b>`,
      `⭐️ ${lang === 'ru' ? 'Оценок' : 'Baholar'}: <b>${m.totalRatings}</b>`,
      `📢 ${lang === 'ru' ? 'Каналов (активных)' : 'Kanallar (faol)'}: <b>${g.totalChannels} (${g.activeMandatoryChannels})</b>`,
      `🛡 ${lang === 'ru' ? 'Админов' : 'Adminlar'}: <b>${g.totalAdmins}</b>`,
    ];

    if (m.topViewed.length > 0) {
      lines.push('', `🔥 <b>${lang === 'ru' ? 'Топ по просмотрам' : "Eng ko'p ko'rilganlar"}:</b>`);
      m.topViewed.forEach((mv, i) => {
        lines.push(`${i + 1}. ${escapeHtml(mv.title)} (${mv.code}) — 👁 ${mv.viewsCount}`);
      });
    }

    await ctx
      .editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:home') })
      .catch(() => {});
  });

  // =========================================================================
  // 7. BROADCAST / ADVERTISEMENTS
  // =========================================================================
  bot.action('adm:ads:start', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'broadcast', 'content', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '📣 <b>Рассылка рекламы</b>\n\nОтправьте текст сообщения или фото с подписью (поддерживается HTML):'
          : "📣 <b>Reklama yuborish</b>\n\nXabar matnini yoki izohli rasm yuboring (HTML qo'llab-quvvatlanadi):",
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(() => {});
  });

  bot.action(/^adm:ads:tgt:(all|uz|ru|premium)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const target = ctx.match[1];
    const user = await upsertUser(ctx.from);
    const session = await getSession(user.id);
    if (!session || session.flow !== 'broadcast') {
      await ctx.reply(t(lang, 'session_expired')).catch(() => {});
      return;
    }

    const targets = await listBroadcastTargets(target);
    const data = { ...(session.data || {}), targetAudience: target, targetCount: targets.length };
    await setSession(user.id, 'broadcast', 'confirm', data);

    const kb = Markup.inlineKeyboard([
      [
        Markup.button.callback(
          lang === 'ru' ? `🚀 Отправить (${targets.length})` : `🚀 Yuborish (${targets.length})`,
          'adm:ads:send'
        ),
      ],
      [Markup.button.callback(t(lang, 'btn_cancel'), 'adm:cancel')],
    ]);

    await ctx
      .editMessageText(
        lang === 'ru'
          ? `📣 <b>Подтверждение рассылки</b>\n\nАудитория: <b>${target}</b>\nПолучателей: <b>${targets.length}</b>\n\nТекст:\n${escapeHtml(data.text || '').slice(0, 600)}`
          : `📣 <b>Reklamani tasdiqlang</b>\n\nAuditoriya: <b>${target}</b>\nQabul qiluvchilar: <b>${targets.length}</b>\n\nMatn:\n${escapeHtml(data.text || '').slice(0, 600)}`,
        { parse_mode: 'HTML', ...kb }
      )
      .catch(() => {});
  });

  bot.action('adm:ads:send', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery(lang === 'ru' ? 'Рассылка запущена...' : 'Yuborish boshlandi...').catch(() => {});
    const user = await upsertUser(ctx.from);
    const session = await getSession(user.id);
    if (!session || session.flow !== 'broadcast') {
      await ctx.reply(t(lang, 'session_expired')).catch(() => {});
      return;
    }

    const data = session.data || {};
    await clearSession(user.id);
    const targets = await listBroadcastTargets(data.targetAudience || 'all');

    let sent = 0;
    let failed = 0;
    const extraKb =
      data.buttonText && data.buttonUrl && /^https?:\/\//i.test(data.buttonUrl)
        ? Markup.inlineKeyboard([[Markup.button.url(data.buttonText, data.buttonUrl)]])
        : undefined;

    await ctx
      .editMessageText(
        lang === 'ru'
          ? `⏳ Идёт отправка (${targets.length})...`
          : `⏳ Yuborilmoqda (${targets.length})...`
      )
      .catch(() => {});

    for (const recipient of targets) {
      try {
        if (data.photoFileId) {
          await ctx.telegram.sendPhoto(recipient.telegramId.toString(), data.photoFileId, {
            caption: data.text || '',
            parse_mode: 'HTML',
            ...(extraKb || {}),
          });
        } else {
          await ctx.telegram.sendMessage(recipient.telegramId.toString(), data.text || '', {
            parse_mode: 'HTML',
            ...(extraKb || {}),
          });
        }
        sent += 1;
      } catch (err) {
        failed += 1;
        if (err.response?.error_code === 403) {
          await prisma.user
            .update({ where: { id: recipient.id }, data: { isBlocked: true } })
            .catch(() => {});
        }
      }
      await sleep(config.broadcastDelayMs);
    }

    await recordAdvertisement({
      text: data.text || '',
      photoFileId: data.photoFileId || null,
      buttonText: data.buttonText || null,
      buttonUrl: data.buttonUrl || null,
      targetAudience: data.targetAudience || 'all',
      sentCount: sent,
      failedCount: failed,
      createdByTg: ctx.from.id,
    });

    await ctx
      .reply(
        lang === 'ru'
          ? `✅ Рассылка завершена!\n📤 Доставлено: <b>${sent}</b>\n❌ Ошибок: <b>${failed}</b>`
          : `✅ Reklama yuborildi!\n📤 Yetkazildi: <b>${sent}</b>\n❌ Xatolik: <b>${failed}</b>`,
        { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:home') }
      )
      .catch(() => {});
  });

  // =========================================================================
  // 8. PREMIUM MANAGEMENT
  // =========================================================================
  bot.action('adm:prem:menu', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const res = await listUsersPaginated({ page: 1, pageSize: 10, onlyPremium: true });
    const lines = [
      `👑 <b>${lang === 'ru' ? 'Управление Premium' : 'Premium boshqaruvi'}</b>`,
      `${lang === 'ru' ? 'Активных подписчиков' : 'Faol obunachilar'}: <b>${res.total}</b>`,
      '',
    ];
    for (const u of res.items) {
      lines.push(
        `• <b>${escapeHtml(u.firstName || 'User')}</b> (<code>${u.telegramId.toString()}</code>) — ${
          lang === 'ru' ? 'до' : 'gacha'
        } <code>${fmtDate(u.premiumUntil)}</code>`
      );
    }

    await ctx
      .editMessageText(lines.join('\n'), {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [
            Markup.button.callback(lang === 'ru' ? '➕ Выдать Premium' : '➕ Premium berish', 'adm:prem:grant'),
            Markup.button.callback(lang === 'ru' ? '➖ Отключить' : "➖ O'chirish", 'adm:prem:revoke'),
          ],
          [Markup.button.callback(t(lang, 'btn_back'), 'adm:home')],
        ]),
      })
      .catch(() => {});
  });

  bot.action('adm:prem:grant', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'premium_grant', 'input', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '👑 Отправьте Telegram ID и количество дней через пробел:\n<code>123456789 30</code>'
          : "👑 Telegram ID va kun sonini probel bilan yuboring:\n<code>123456789 30</code>",
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(() => {});
  });

  bot.action('adm:prem:revoke', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'premium_revoke', 'input', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '👑 Отправьте Telegram ID пользователя для отключения Premium:'
          : "👑 Premiumni o'chirish uchun foydalanuvchi Telegram ID sini yuboring:",
        cancelKb(lang)
      )
      .catch(() => {});
  });

  // =========================================================================
  // 9. EXPORT DATABASE (JSON DOCUMENT)
  // =========================================================================
  bot.action('adm:export', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.answerCbQuery(lang === 'ru' ? 'Формирую экспорт...' : 'Eksport tayyorlanmoqda...').catch(() => {});
    try {
      const { snapshot, json } = await exportDatabaseSnapshot();
      const buffer = Buffer.from(json, 'utf8');
      const stamp = new Date().toISOString().slice(0, 10);
      await ctx.replyWithDocument(
        { source: buffer, filename: `playx-kino-backup-${stamp}.json` },
        {
          caption:
            lang === 'ru'
              ? `📦 Экспорт базы PLAYX KINO\n👥 Пользователей: ${snapshot.counts.users}\n🎬 Фильмов: ${snapshot.counts.movies}\n📢 Каналов: ${snapshot.counts.channels}`
              : `📦 PLAYX KINO baza eksporti\n👥 Foydalanuvchilar: ${snapshot.counts.users}\n🎬 Kinolar: ${snapshot.counts.movies}\n📢 Kanallar: ${snapshot.counts.channels}`,
        }
      );
    } catch (err) {
      logger('error', 'admin_export_failed', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  });

  // =========================================================================
  // 10. BOT SETTINGS
  // =========================================================================
  async function showSettings(ctx) {
    const lang = ctx.state?.lang || 'uz';
    const settings = await getAllSettings();
    const lines = [
      `⚙️ <b>${lang === 'ru' ? 'Настройки бота' : 'Bot sozlamalari'}</b>`,
      '',
      `• <b>restrict_premium_content</b>: <code>${escapeHtml(settings.restrict_premium_content || 'true')}</code>`,
      `• <b>maintenance_mode</b>: <code>${escapeHtml(settings.maintenance_mode || 'false')}</code>`,
      `• <b>referral_reward_days</b>: <code>${escapeHtml(settings.referral_reward_days || '3')}</code>`,
      `• <b>premium_price_text</b>: <code>${escapeHtml(settings.premium_price_text || '—')}</code>`,
    ];

    const kb = Markup.inlineKeyboard([
      [
        Markup.button.callback(
          `Premium lock: ${settings.restrict_premium_content === 'true' ? 'ON' : 'OFF'}`,
          'adm:set:tog:restrict_premium_content'
        ),
      ],
      [
        Markup.button.callback(
          `Maintenance: ${settings.maintenance_mode === 'true' ? 'ON' : 'OFF'}`,
          'adm:set:tog:maintenance_mode'
        ),
      ],
      [
        Markup.button.callback('🎁 Ref days', 'adm:set:ed:referral_reward_days'),
        Markup.button.callback('💎 Price text', 'adm:set:ed:premium_price_text'),
      ],
      [
        Markup.button.callback('🇺🇿 Welcome UZ', 'adm:set:ed:welcome_uz'),
        Markup.button.callback('🇷🇺 Welcome RU', 'adm:set:ed:welcome_ru'),
      ],
      [Markup.button.callback(t(lang, 'btn_back'), 'adm:home')],
    ]);

    await ctx.editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(() => {});
  }

  bot.action('adm:set:list', requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showSettings(ctx);
  });

  bot.action(/^adm:set:tog:(restrict_premium_content|maintenance_mode)$/, requireAdmin, async (ctx) => {
    const key = ctx.match[1];
    const all = await getAllSettings();
    const next = all[key] === 'true' ? 'false' : 'true';
    await setSetting(key, next);
    await ctx.answerCbQuery(`${key}: ${next}`).catch(() => {});
    await showSettings(ctx);
  });

  bot.action(/^adm:set:ed:([a-z_]+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const key = ctx.match[1];
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'edit_setting', key, { key });
    await ctx
      .editMessageText(
        lang === 'ru'
          ? `⚙️ Отправьте новое значение для <code>${key}</code>:`
          : `⚙️ <code>${key}</code> uchun yangi qiymatni yuboring:`,
        { parse_mode: 'HTML', ...cancelKb(lang) }
      )
      .catch(() => {});
  });

  // =========================================================================
  // 11. ADMINS MANAGEMENT (ROOT ONLY FOR ADD/REMOVE)
  // =========================================================================
  async function showAdmins(ctx) {
    const lang = ctx.state?.lang || 'uz';
    const admins = await listAdmins();
    const lines = [`🛡 <b>${lang === 'ru' ? 'Администраторы' : 'Administratorlar'}</b>`, ''];
    const rows = [];
    for (const a of admins) {
      const rootFlag = isRootAdmin(a.telegramId);
      lines.push(`• <code>${a.telegramId.toString()}</code> — ${rootFlag ? '👑 Owner' : '🛡 Admin'}`);
      if (!rootFlag && isRootAdmin(ctx.from?.id)) {
        rows.push([
          Markup.button.callback(
            `🗑 ${a.telegramId.toString()}`,
            `adm:adm:del:${a.telegramId.toString()}`
          ),
        ]);
      }
    }
    if (isRootAdmin(ctx.from?.id)) {
      rows.push([
        Markup.button.callback(lang === 'ru' ? '➕ Добавить админа' : "➕ Admin qo'shish", 'adm:adm:add'),
      ]);
    }
    rows.push([Markup.button.callback(t(lang, 'btn_back'), 'adm:home')]);

    await ctx
      .editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) })
      .catch(() => {});
  }

  bot.action('adm:adm:list', requireAdmin, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showAdmins(ctx);
  });

  bot.action('adm:adm:add', requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    if (!isRootAdmin(ctx.from?.id)) {
      await ctx.answerCbQuery(t(lang, 'admin_denied'), { show_alert: true }).catch(() => {});
      return;
    }
    await ctx.answerCbQuery().catch(() => {});
    const user = await upsertUser(ctx.from);
    await setSession(user.id, 'add_admin', 'tg_id', {});
    await ctx
      .editMessageText(
        lang === 'ru'
          ? '🛡 Отправьте Telegram ID нового администратора:'
          : '🛡 Yangi administratorning Telegram ID sini yuboring:',
        cancelKb(lang)
      )
      .catch(() => {});
  });

  bot.action(/^adm:adm:del:(\d+)$/, requireAdmin, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    if (!isRootAdmin(ctx.from?.id)) {
      await ctx.answerCbQuery(t(lang, 'admin_denied'), { show_alert: true }).catch(() => {});
      return;
    }
    try {
      await removeAdmin(ctx.match[1]);
      await ctx.answerCbQuery(lang === 'ru' ? 'Удалён' : "O'chirildi").catch(() => {});
    } catch (err) {
      await ctx.answerCbQuery(err.message, { show_alert: true }).catch(() => {});
    }
    await showAdmins(ctx);
  });

  // =========================================================================
  // 12. MEDIA HANDLERS FOR ACTIVE ADMIN WIZARDS (PHOTO / VIDEO / DOCUMENT)
  // =========================================================================
  bot.on(['photo', 'video', 'document'], async (ctx, next) => {
    const handled = await handleAdminSessionInput(ctx);
    if (handled) return;
    return next();
  });
}

async function sendAddMoviePreview(ctx, data, lang) {
  const lines = [
    lang === 'ru' ? '🎬 <b>Предпросмотр фильма (9/9)</b>' : "🎬 <b>Kino ma'lumotlari (9/9)</b>",
    '',
    `📌 ${lang === 'ru' ? 'Название' : 'Nomi'}: <b>${escapeHtml(data.title || '—')}</b>`,
    `📝 ${lang === 'ru' ? 'Описание' : 'Tavsif'}: ${escapeHtml((data.description || '—').slice(0, 200))}`,
    `📅 ${lang === 'ru' ? 'Год' : 'Yil'}: <b>${data.year || '—'}</b>`,
    `📂 ${lang === 'ru' ? 'Жанр' : 'Janr'}: <b>${escapeHtml(data.genre || '—')}</b>`,
    `🌐 ${lang === 'ru' ? 'Язык' : 'Til'}: <b>${escapeHtml(data.language || "O'zbekcha")}</b>`,
    `🎞 ${lang === 'ru' ? 'Качество' : 'Sifat'}: <b>${escapeHtml(data.quality || 'HD')}</b>`,
    `🔢 ${lang === 'ru' ? 'Код' : 'Kod'}: <code>${escapeHtml(data.code || 'AUTO')}</code>`,
    `🖼 Poster: <b>${data.posterFileId ? '✅' : '❌'}</b> | 🎥 Video: <b>${data.videoFileId ? '✅' : '❌'}</b>`,
    `👑 Premium: <b>${data.isPremiumOnly ? '✅' : '❌'}</b>`,
  ];

  const kb = Markup.inlineKeyboard([
    [Markup.button.callback(lang === 'ru' ? '✅ Сохранить фильм' : '✅ Kinoni saqlash', 'adm:am:save')],
    [Markup.button.callback(t(lang, 'btn_cancel'), 'adm:cancel')],
  ]);

  if (ctx.callbackQuery) {
    await ctx.editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(async () => {
      await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', ...kb });
    });
  } else {
    await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', ...kb });
  }
}

/**
 * Processes text/photo/video/document inputs for active admin sessions.
 * Returns true if the message was consumed by an admin flow, false otherwise.
 */
export async function handleAdminSessionInput(ctx) {
  const tgId = ctx.from?.id;
  if (!tgId || !(await isAdmin(tgId))) return false;

  const user = ctx.state?.dbUser || (await upsertUser(ctx.from));
  ctx.state.dbUser = user;
  const session = await getSession(user.id);
  if (!session) return false;

  const lang = ctx.state?.lang || 'uz';
  const text = (ctx.message?.text || '').trim();
  const caption = (ctx.message?.caption || '').trim();
  const photo = ctx.message?.photo?.[ctx.message.photo.length - 1];
  const video = ctx.message?.video;
  const doc = ctx.message?.document;
  const data = { ...(session.data || {}) };

  // Global cancel word
  if (text.toLowerCase() === '/cancel' || text === t('uz', 'btn_cancel') || text === t('ru', 'btn_cancel')) {
    await clearSession(user.id);
    await ctx.reply(t(lang, 'cancelled')).catch(() => {});
    await sendAdminPanel(ctx);
    return true;
  }

  try {
    // ---- ADD MOVIE ----
    if (session.flow === 'add_movie') {
      if (session.step === 'title' && text) {
        data.title = text;
        await setSession(user.id, 'add_movie', 'description', data);
        await ctx.reply(
          lang === 'ru'
            ? '📝 <b>Описание (2/9)</b>\nОтправьте описание фильма (или <code>-</code> чтобы пропустить):'
            : "📝 <b>Tavsif (2/9)</b>\nKino tavsifini yuboring (o'tkazish uchun <code>-</code>):",
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'description' && text) {
        data.description = text === '-' ? '' : text;
        await setSession(user.id, 'add_movie', 'year', data);
        await ctx.reply(
          lang === 'ru' ? '📅 <b>Год выпуска (3/9)</b>\nНапример: 2024' : '📅 <b>Chiqarilgan yil (3/9)</b>\nMasalan: 2024',
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'year' && text) {
        const y = Number(text);
        if (!Number.isInteger(y) || y < 1888 || y > new Date().getFullYear() + 5) {
          await ctx.reply(lang === 'ru' ? '⚠️ Введите корректный год (1888–2030):' : '⚠️ To‘g‘ri yil kiriting:');
          return true;
        }
        data.year = y;
        await setSession(user.id, 'add_movie', 'category', data);
        const cats = await listCategories();
        const rows = [];
        for (let i = 0; i < cats.length; i += 2) {
          rows.push(
            cats.slice(i, i + 2).map((c) =>
              Markup.button.callback(lang === 'ru' ? c.nameRu : c.nameUz, `adm:am:cat:${c.id}`)
            )
          );
        }
        rows.push([Markup.button.callback(lang === 'ru' ? 'Пропустить' : "O'tkazib yuborish", 'adm:am:cat:skip')]);
        rows.push([Markup.button.callback(t(lang, 'btn_cancel'), 'adm:cancel')]);
        await ctx.reply(
          lang === 'ru' ? '📂 <b>Выберите категорию (4/9):</b>' : '📂 <b>Kategoriyani tanlang (4/9):</b>',
          { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) }
        );
        return true;
      }

      if (session.step === 'language' && text) {
        data.language = text;
        await setSession(user.id, 'add_movie', 'quality', data);
        await ctx.reply(
          lang === 'ru'
            ? '🎞 <b>Качество (6/9)</b>\nНапример: HD, FullHD 1080p, 4K'
            : '🎞 <b>Sifat (6/9)</b>\nMasalan: HD, FullHD 1080p, 4K',
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'quality' && text) {
        data.quality = text;
        await setSession(user.id, 'add_movie', 'poster', data);
        await ctx.reply(
          lang === 'ru'
            ? '🖼 <b>Постер фильма (7/9)</b>\nОтправьте фото постера (или <code>-</code> чтобы пропустить):'
            : "🖼 <b>Kino posteri (7/9)</b>\nPoster rasmini yuboring (o'tkazish uchun <code>-</code>):",
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'poster') {
        if (photo) {
          data.posterFileId = photo.file_id;
        } else if (text === '-') {
          data.posterFileId = null;
        } else {
          await ctx.reply(lang === 'ru' ? 'Отправьте фото или -' : 'Rasm yuboring yoki -');
          return true;
        }
        await setSession(user.id, 'add_movie', 'video', data);
        await ctx.reply(
          lang === 'ru'
            ? '🎥 <b>Видеофайл (8/9)</b>\nОтправьте видео/файл фильма (или <code>-</code> чтобы добавить позже):'
            : "🎥 <b>Video fayl (8/9)</b>\nKino videosini yuboring (keyinroq qo'shish uchun <code>-</code>):",
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'video') {
        if (video) {
          data.videoFileId = video.file_id;
          data.durationMin = video.duration ? Math.round(video.duration / 60) : null;
        } else if (doc) {
          data.videoFileId = doc.file_id;
        } else if (text === '-') {
          data.videoFileId = null;
        } else {
          await ctx.reply(lang === 'ru' ? 'Отправьте видео/документ или -' : 'Video/hujjat yuboring yoki -');
          return true;
        }
        await setSession(user.id, 'add_movie', 'code', data);
        await ctx.reply(
          lang === 'ru'
            ? '🔢 Отправьте уникальный код фильма (или <code>auto</code> для автогенерации):'
            : "🔢 Kino uchun unikal kod yuboring (avtomatik yaratish uchun <code>auto</code>):",
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'code' && text) {
        if (text.toLowerCase() === 'auto') {
          data.code = null;
        } else {
          const clean = text.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
          const exists = await prisma.movie.findUnique({ where: { code: clean } });
          if (exists) {
            await ctx.reply(
              lang === 'ru'
                ? `⚠️ Код <code>${escapeHtml(clean)}</code> уже занят. Введите другой или <code>auto</code>:`
                : `⚠️ <code>${escapeHtml(clean)}</code> kodi band. Boshqa kod yoki <code>auto</code> yuboring:`,
              { parse_mode: 'HTML' }
            );
            return true;
          }
          data.code = clean;
        }
        await setSession(user.id, 'add_movie', 'premium', data);
        await ctx.reply(
          lang === 'ru' ? '👑 Сделать фильм доступным только для Premium?' : '👑 Kino faqat Premium foydalanuvchilar uchun bo‘lsinmi?',
          Markup.inlineKeyboard([
            [
              Markup.button.callback(lang === 'ru' ? '👑 Да (Premium)' : '👑 Ha (Premium)', 'adm:am:prem:1'),
              Markup.button.callback(lang === 'ru' ? '🆓 Нет (Для всех)' : "🆓 Yo'q (Hammaga)", 'adm:am:prem:0'),
            ],
            [Markup.button.callback(t(lang, 'btn_cancel'), 'adm:cancel')],
          ])
        );
        return true;
      }
      return false;
    }

    // ---- EDIT MOVIE ----
    if (session.flow === 'edit_movie') {
      const movieId = data.movieId;
      const field = session.step;
      let patch = {};
      if (field === 'poster') {
        if (!photo) {
          await ctx.reply(lang === 'ru' ? 'Отправьте фото.' : 'Rasm yuboring.');
          return true;
        }
        patch = { posterFileId: photo.file_id };
      } else if (field === 'video') {
        const fid = video?.file_id || doc?.file_id;
        if (!fid) {
          await ctx.reply(lang === 'ru' ? 'Отправьте видеофайл.' : 'Video fayl yuboring.');
          return true;
        }
        patch = { videoFileId: fid };
      } else if (field === 'year') {
        patch = { year: Number(text) };
      } else if (text) {
        patch = { [field]: text };
      } else {
        return false;
      }

      await updateMovie(movieId, patch);
      await clearSession(user.id);
      await ctx.reply(
        lang === 'ru' ? '✅ Изменения сохранены.' : "✅ O'zgarishlar saqlandi.",
        backHomeKb(lang, `adm:m:view:${movieId}`)
      );
      return true;
    }

    // ---- ADD MOVIE PART ----
    if (session.flow === 'add_part') {
      const fid = video?.file_id || doc?.file_id;
      if (!fid) {
        await ctx.reply(lang === 'ru' ? 'Отправьте видео или документ.' : 'Video yoki hujjat yuboring.');
        return true;
      }
      const part = await addMoviePart(data.movieId, {
        fileId: fid,
        title: caption || null,
        fileSize: video?.file_size || doc?.file_size || null,
        duration: video?.duration || null,
      });
      await clearSession(user.id);
      await ctx.reply(
        lang === 'ru'
          ? `✅ Часть #${part.partNumber} добавлена!`
          : `✅ ${part.partNumber}-qism qo'shildi!`,
        backHomeKb(lang, `adm:mp:list:${data.movieId}`)
      );
      return true;
    }

    // ---- ADD CATEGORY ----
    if (session.flow === 'add_category' && text) {
      const [nameUz, nameRu] = text.split('|').map((s) => s.trim());
      if (!nameUz) {
        await ctx.reply(lang === 'ru' ? 'Введите название категории.' : 'Kategoriya nomini kiriting.');
        return true;
      }
      await createCategory({ nameUz, nameRu: nameRu || nameUz });
      await clearSession(user.id);
      await ctx.reply(
        lang === 'ru' ? '✅ Категория добавлена.' : "✅ Kategoriya qo'shildi.",
        backHomeKb(lang, 'adm:cat:list')
      );
      return true;
    }

    // ---- ADD CHANNEL (AUTO-DETECT + HONEST ERROR REPORTING) ----
    if (session.flow === 'add_channel' && text) {
      if (session.step === 'input') {
        const inspect = await detectAndInspectChannel(ctx.telegram, text);
        if (!inspect.ok) {
          if (inspect.error === 'PRIVATE_INVITE_NEEDS_ID' && inspect.parsed?.inviteLink) {
            await setSession(user.id, 'add_channel', 'private_id', {
              inviteLink: inspect.parsed.inviteLink,
            });
            await ctx.reply(
              lang === 'ru'
                ? '🔒 Это приватная пригласительная ссылка.\n\nTelegram Bot API не позволяет получить ID канала только по invite-ссылке.\nОтправьте числовой ID канала (например <code>-1001234567890</code>) — ссылка будет сохранена автоматически:'
                : "🔒 Bu yopiq taklif havolasi.\n\nTelegram Bot API faqat invite havola orqali kanal ID sini ola olmaydi.\nKanalning raqamli ID sini yuboring (masalan <code>-1001234567890</code>) — havola avtomatik saqlanadi:",
              { parse_mode: 'HTML', ...cancelKb(lang) }
            );
            return true;
          }
          await ctx.reply(
            lang === 'ru'
              ? `❌ Канал НЕ подключён!\nПричина: <code>${escapeHtml(inspect.message)}</code>\n\nПроверьте формат и убедитесь, что бот добавлен в канал.`
              : `❌ Kanal ULANA OLMADI!\nSabab: <code>${escapeHtml(inspect.message)}</code>\n\nFormatni tekshiring va bot kanalga qo'shilganiga ishonch hosil qiling.`,
            { parse_mode: 'HTML', ...cancelKb(lang) }
          );
          return true;
        }

        const { channel, updated } = await saveChannel({
          ...inspect.channel,
          isMandatory: true,
          isActive: true,
        });
        await clearSession(user.id);
        await ctx.reply(
          lang === 'ru'
            ? `${updated ? '♻️ Канал обновлён' : '✅ Канал добавлен'}!\n\n📢 <b>${escapeHtml(channel.title)}</b>\n🆔 <code>${escapeHtml(channel.telegramId)}</code>\n📂 Тип: <b>${channel.type}</b>\n🤖 Бот админ: <b>${channel.botIsAdmin ? '✅ Да' : '⚠️ НЕТ — выдайте права администратора!'}</b>`
            : `${updated ? '♻️ Kanal yangilandi' : "✅ Kanal qo'shildi"}!\n\n📢 <b>${escapeHtml(channel.title)}</b>\n🆔 <code>${escapeHtml(channel.telegramId)}</code>\n📂 Turi: <b>${channel.type}</b>\n🤖 Bot admin: <b>${channel.botIsAdmin ? '✅ Ha' : "⚠️ YO'Q — botga admin huquqi bering!"}</b>`,
          { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:ch:list') }
        );
        return true;
      }

      if (session.step === 'private_id') {
        const inspect = await detectAndInspectChannel(ctx.telegram, text, {
          fallbackInviteLink: data.inviteLink || null,
          forcedType: 'private',
        });
        if (!inspect.ok) {
          await ctx.reply(
            lang === 'ru'
              ? `❌ Не удалось проверить канал: <code>${escapeHtml(inspect.message)}</code>\nУбедитесь, что бот добавлен в канал как администратор.`
              : `❌ Kanalni tekshirib bo'lmadi: <code>${escapeHtml(inspect.message)}</code>\nBot kanalga administrator qilib qo'shilganini tekshiring.`,
            { parse_mode: 'HTML', ...cancelKb(lang) }
          );
          return true;
        }
        const { channel } = await saveChannel({
          ...inspect.channel,
          inviteLink: data.inviteLink || inspect.channel.inviteLink,
          isMandatory: true,
          isActive: true,
        });
        await clearSession(user.id);
        await ctx.reply(
          lang === 'ru'
            ? `✅ Закрытый канал сохранён!\n📢 <b>${escapeHtml(channel.title)}</b>\n🤖 Бот админ: <b>${channel.botIsAdmin ? '✅' : '⚠️'}</b>`
            : `✅ Yopiq kanal saqlandi!\n📢 <b>${escapeHtml(channel.title)}</b>\n🤖 Bot admin: <b>${channel.botIsAdmin ? '✅' : '⚠️'}</b>`,
          { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:ch:list') }
        );
        return true;
      }
    }

    // ---- BROADCAST ----
    if (session.flow === 'broadcast') {
      if (session.step === 'content') {
        if (photo) {
          data.photoFileId = photo.file_id;
          data.text = caption || '';
        } else if (text) {
          data.photoFileId = null;
          data.text = text;
        } else {
          await ctx.reply(lang === 'ru' ? 'Отправьте текст или фото.' : 'Matn yoki rasm yuboring.');
          return true;
        }
        await setSession(user.id, 'broadcast', 'button', data);
        await ctx.reply(
          lang === 'ru'
            ? '🔗 Добавить URL-кнопку?\nФормат: <code>Текст кнопки | https://example.com</code>\nили <code>-</code> чтобы пропустить:'
            : "🔗 URL tugma qo'shasizmi?\nFormat: <code>Tugma matni | https://example.com</code>\nyoki o'tkazish uchun <code>-</code>:",
          { parse_mode: 'HTML', ...cancelKb(lang) }
        );
        return true;
      }

      if (session.step === 'button' && text) {
        if (text !== '-') {
          const [bText, bUrl] = text.split('|').map((s) => s.trim());
          if (!bText || !bUrl || !/^https?:\/\//i.test(bUrl)) {
            await ctx.reply(
              lang === 'ru'
                ? '⚠️ Неверный формат. Используйте: <code>Текст | https://...</code> или <code>-</code>'
                : "⚠️ Noto'g'ri format. Masalan: <code>Matn | https://...</code> yoki <code>-</code>",
              { parse_mode: 'HTML' }
            );
            return true;
          }
          data.buttonText = bText;
          data.buttonUrl = bUrl;
        }
        await setSession(user.id, 'broadcast', 'target', data);
        await ctx.reply(
          lang === 'ru' ? '🎯 Выберите аудиторию:' : '🎯 Auditoriyani tanlang:',
          Markup.inlineKeyboard([
            [
              Markup.button.callback(lang === 'ru' ? '👥 Все' : '👥 Hammaga', 'adm:ads:tgt:all'),
              Markup.button.callback('👑 Premium', 'adm:ads:tgt:premium'),
            ],
            [
              Markup.button.callback('🇺🇿 UZ', 'adm:ads:tgt:uz'),
              Markup.button.callback('🇷🇺 RU', 'adm:ads:tgt:ru'),
            ],
            [Markup.button.callback(t(lang, 'btn_cancel'), 'adm:cancel')],
          ])
        );
        return true;
      }
    }

    // ---- PREMIUM GRANT / REVOKE ----
    if (session.flow === 'premium_grant' && text) {
      const [idStr, daysStr] = text.split(/\s+/);
      if (!/^\d+$/.test(idStr || '')) {
        await ctx.reply(lang === 'ru' ? '⚠️ Формат: <code>123456789 30</code>' : '⚠️ Format: <code>123456789 30</code>', {
          parse_mode: 'HTML',
        });
        return true;
      }
      const days = Math.max(1, Number(daysStr) || 30);
      const found = await getUserByTelegramId(idStr);
      if (!found) {
        await ctx.reply(lang === 'ru' ? '❌ Пользователь не найден в базе.' : '❌ Foydalanuvchi bazada topilmadi.');
        return true;
      }
      const res = await activatePremium(idStr, days, { grantedByTg: ctx.from.id, source: 'admin' });
      await clearSession(user.id);
      await ctx.telegram
        .sendMessage(
          idStr,
          found.language === 'ru'
            ? `👑 Вам активирован <b>Premium</b> на ${days} дн. (до ${fmtDate(res.expiresAt)})!`
            : `👑 Sizga <b>${days} kunlik Premium</b> faollashtirildi (${fmtDate(res.expiresAt)} gacha)!`,
          { parse_mode: 'HTML' }
        )
        .catch(() => {});
      await ctx.reply(
        `✅ Premium activated for <code>${idStr}</code> until <code>${fmtDate(res.expiresAt)}</code>.`,
        { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:prem:menu') }
      );
      return true;
    }

    if (session.flow === 'premium_revoke' && text) {
      if (!/^\d+$/.test(text)) {
        await ctx.reply(lang === 'ru' ? '⚠️ Отправьте числовой Telegram ID.' : '⚠️ Raqamli Telegram ID yuboring.');
        return true;
      }
      const res = await deactivatePremium(text);
      await clearSession(user.id);
      await ctx.reply(
        res
          ? `✅ Premium deactivated for <code>${text}</code>.`
          : lang === 'ru'
          ? '❌ Пользователь не найден.'
          : '❌ Foydalanuvchi topilmadi.',
        { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:prem:menu') }
      );
      return true;
    }

    // ---- EDIT SETTING ----
    if (session.flow === 'edit_setting' && text) {
      await setSetting(data.key, text);
      await clearSession(user.id);
      await ctx.reply(
        `✅ <code>${escapeHtml(data.key)}</code> updated.`,
        { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:set:list') }
      );
      return true;
    }

    // ---- ADD ADMIN ----
    if (session.flow === 'add_admin' && text) {
      if (!isRootAdmin(ctx.from.id)) {
        await clearSession(user.id);
        return true;
      }
      if (!/^\d+$/.test(text)) {
        await ctx.reply(lang === 'ru' ? '⚠️ Отправьте числовой Telegram ID.' : '⚠️ Raqamli Telegram ID yuboring.');
        return true;
      }
      await addAdmin(text, { addedByTg: ctx.from.id });
      await clearSession(user.id);
      await ctx.reply(
        `✅ Admin <code>${text}</code> added.`,
        { parse_mode: 'HTML', ...backHomeKb(lang, 'adm:adm:list') }
      );
      return true;
    }
  } catch (err) {
    logger('error', 'admin_session_input_error', { flow: session.flow, step: session.step, error: err.message });
    await ctx.reply(`⚠️ ${escapeHtml(err.message || t(lang, 'db_error'))}`, { parse_mode: 'HTML' }).catch(() => {});
    return true;
  }

  return false;
}
