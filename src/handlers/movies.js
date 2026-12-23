import { Markup } from 'telegraf';
import { t, escapeHtml } from '../middleware/language.js';
import { upsertUser, isUserPremiumActive, getSetting, clearSession } from '../services/userService.js';
import {
  findMovieByCodeOrQuery,
  getMovieById,
  getTopMovies,
  isFavorite,
  listMovieParts,
  rateMovie,
  recordMovieView,
} from '../services/movieService.js';
import { ensureSubscribed } from './subscription.js';
import { logger } from '../config.js';

export function formatMovieCaption(movie, lang = 'uz') {
  const catName = movie.category
    ? lang === 'ru'
      ? movie.category.nameRu
      : movie.category.nameUz
    : movie.genre || '—';

  const lines = [
    `${movie.isPremiumOnly ? '👑 ' : '🎬 '}<b>${escapeHtml(movie.title)}</b>`,
    '',
    `🔢 ${lang === 'ru' ? 'Код' : 'Kod'}: <code>${escapeHtml(movie.code)}</code>`,
    `📅 ${lang === 'ru' ? 'Год' : 'Yil'}: <b>${movie.year}</b>`,
    `📂 ${lang === 'ru' ? 'Жанр' : 'Janr'}: <b>${escapeHtml(catName)}</b>`,
    `🌐 ${lang === 'ru' ? 'Язык' : 'Til'}: <b>${escapeHtml(movie.language || "O'zbekcha")}</b>`,
    `🎞 ${lang === 'ru' ? 'Качество' : 'Sifat'}: <b>${escapeHtml(movie.quality || 'HD')}</b>`,
  ];

  if (movie.durationMin) {
    lines.push(
      `⏱ ${lang === 'ru' ? 'Длительность' : 'Davomiyligi'}: <b>${movie.durationMin} ${
        lang === 'ru' ? 'мин' : 'daq'
      }</b>`
    );
  }

  lines.push(
    `⭐️ ${lang === 'ru' ? 'Рейтинг' : 'Reyting'}: <b>${movie.averageRating || 0}/5</b> (${movie.ratingCount || 0})`,
    `👁 ${lang === 'ru' ? 'Просмотров' : "Ko'rishlar"}: <b>${movie.viewsCount || 0}</b>`
  );

  if (movie.isPremiumOnly) {
    lines.push(`👑 <b>${lang === 'ru' ? 'Только для Premium' : 'Faqat Premium uchun'}</b>`);
  }

  if (movie.description) {
    const desc = movie.description.slice(0, 650);
    lines.push('', `📝 ${escapeHtml(desc)}`);
  }

  return lines.join('\n').slice(0, 1020);
}

export async function buildMovieKeyboard(movie, userId, lang = 'uz') {
  const fav = userId ? await isFavorite(userId, movie.id) : false;
  const rows = [];

  if (movie.parts && movie.parts.length > 0) {
    rows.push([
      Markup.button.callback(
        `${t(lang, 'movie_parts_btn')} (${movie.parts.length})`,
        `movie:parts:${movie.id}`
      ),
    ]);
  } else {
    rows.push([Markup.button.callback(t(lang, 'movie_watch_btn'), `movie:watch:${movie.id}`)]);
  }

  rows.push([
    Markup.button.callback(
      t(lang, fav ? 'movie_fav_remove' : 'movie_fav_add'),
      `fav:toggle:${movie.id}`
    ),
  ]);

  rows.push([
    Markup.button.callback('1⭐', `movie:rate:${movie.id}:1`),
    Markup.button.callback('2⭐', `movie:rate:${movie.id}:2`),
    Markup.button.callback('3⭐', `movie:rate:${movie.id}:3`),
    Markup.button.callback('4⭐', `movie:rate:${movie.id}:4`),
    Markup.button.callback('5⭐', `movie:rate:${movie.id}:5`),
  ]);

  return Markup.inlineKeyboard(rows);
}

export async function sendMovieCard(ctx, movie, { refreshKeyboardOnly = false } = {}) {
  const lang = ctx.state?.lang || 'uz';
  const user = ctx.state?.dbUser || (await upsertUser(ctx.from));
  ctx.state.dbUser = user;

  const keyboard = await buildMovieKeyboard(movie, user.id, lang);

  if (refreshKeyboardOnly && ctx.callbackQuery) {
    await ctx.editMessageReplyMarkup(keyboard.reply_markup).catch(() => {});
    return;
  }

  const caption = formatMovieCaption(movie, lang);

  if (movie.posterFileId) {
    try {
      await ctx.replyWithPhoto(movie.posterFileId, {
        caption,
        parse_mode: 'HTML',
        ...keyboard,
      });
      return;
    } catch (err) {
      logger('warn', 'movie_poster_send_fallback', { movieId: movie.id, error: err.message });
    }
  }

  await ctx.reply(caption, { parse_mode: 'HTML', ...keyboard }).catch((err) => {
    logger('error', 'movie_card_send_error', { movieId: movie.id, error: err.message });
  });
}

async function canWatchMovie(ctx, movie) {
  const lang = ctx.state?.lang || 'uz';
  const user = ctx.state?.dbUser || (await upsertUser(ctx.from));
  ctx.state.dbUser = user;

  if (!movie.isPremiumOnly) return true;

  const restrictSetting = await getSetting('restrict_premium_content', 'true');
  if (restrictSetting !== 'true') return true;

  if (isUserPremiumActive(user)) return true;

  const priceInfo = await getSetting('premium_price_text', '');
  const text = priceInfo
    ? `${t(lang, 'movie_premium_locked')}\n\n💎 ${escapeHtml(priceInfo)}`
    : t(lang, 'movie_premium_locked');

  if (ctx.callbackQuery) {
    await ctx.answerCbQuery(lang === 'ru' ? 'Только для Premium!' : 'Faqat Premium uchun!', {
      show_alert: true,
    }).catch(() => {});
  }
  await ctx
    .reply(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([[Markup.button.callback(t(lang, 'btn_referral'), 'ref:open')]]),
    })
    .catch(() => {});
  return false;
}

export async function sendMovieVideo(ctx, movie, part = null) {
  const lang = ctx.state?.lang || 'uz';
  const fileId = part ? part.fileId : movie.videoFileId;
  if (!fileId) {
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery(t(lang, 'movie_no_video'), { show_alert: true }).catch(() => {});
    } else {
      await ctx.reply(t(lang, 'movie_no_video')).catch(() => {});
    }
    return;
  }

  const allowed = await canWatchMovie(ctx, movie);
  if (!allowed) return;

  const partSuffix = part
    ? ` — ${part.partNumber}-${t(lang, 'movie_part_label')}${part.title ? ` (${escapeHtml(part.title)})` : ''}`
    : '';
  const caption = `🎬 <b>${escapeHtml(movie.title)}</b>${partSuffix}\n🔢 ${
    lang === 'ru' ? 'Код' : 'Kod'
  }: <code>${escapeHtml(movie.code)}</code>\n\n🍿 PLAYX KINO`;

  try {
    await ctx.replyWithVideo(fileId, {
      caption,
      parse_mode: 'HTML',
      supports_streaming: true,
    });
    if (ctx.state?.dbUser?.id) {
      await recordMovieView(ctx.state.dbUser.id, movie.id);
    }
  } catch (videoErr) {
    // Fallback to sendDocument if the saved file_id belongs to a document
    try {
      await ctx.replyWithDocument(fileId, {
        caption,
        parse_mode: 'HTML',
      });
      if (ctx.state?.dbUser?.id) {
        await recordMovieView(ctx.state.dbUser.id, movie.id);
      }
    } catch (docErr) {
      logger('error', 'movie_delivery_failed', {
        movieId: movie.id,
        error: docErr.message || videoErr.message,
      });
      await ctx.reply(t(lang, 'movie_no_video')).catch(() => {});
    }
  }
}

export async function handleMovieSearchQuery(ctx, rawQuery) {
  const lang = ctx.state?.lang || 'uz';
  const query = String(rawQuery || '').trim();
  if (!query) return;

  const subscribed = await ensureSubscribed(ctx, `movie_${query.slice(0, 20)}`);
  if (!subscribed) return;

  const { exact, matches } = await findMovieByCodeOrQuery(query, { limit: 8 });
  if (exact) {
    await sendMovieCard(ctx, exact);
    return;
  }

  if (matches.length === 0) {
    await ctx.reply(t(lang, 'movie_not_found')).catch(() => {});
    return;
  }

  if (matches.length === 1) {
    await sendMovieCard(ctx, matches[0]);
    return;
  }

  const rows = matches.map((m) => [
    Markup.button.callback(
      `${m.isPremiumOnly ? '👑 ' : '🎬 '}${m.title} (${m.code})`,
      `movie:open:${m.id}`
    ),
  ]);
  await ctx
    .reply(`${t(lang, 'search_results_title')}: «<b>${escapeHtml(query)}</b>»`, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard(rows),
    })
    .catch(() => {});
}

export function registerMovieHandlers(bot, { onCheckAdminSession } = {}) {
  // "Watch Movie" button prompt
  async function promptWatch(ctx) {
    const lang = ctx.state?.lang || 'uz';
    const subscribed = await ensureSubscribed(ctx, 'watch');
    if (!subscribed) return;
    if (ctx.state?.dbUser?.id) await clearSession(ctx.state.dbUser.id);
    await ctx.reply(t(lang, 'enter_movie_code'), { parse_mode: 'HTML' }).catch(() => {});
  }

  bot.hears([t('uz', 'btn_watch'), t('ru', 'btn_watch')], promptWatch);
  bot.command('watch', promptWatch);

  // "Top Movies" button
  async function showTopMovies(ctx) {
    const lang = ctx.state?.lang || 'uz';
    try {
      const subscribed = await ensureSubscribed(ctx, 'top');
      if (!subscribed) return;

      const movies = await getTopMovies(10);
      if (movies.length === 0) {
        await ctx.reply(t(lang, 'top_movies_empty')).catch(() => {});
        return;
      }

      const lines = [t(lang, 'top_movies_title'), ''];
      movies.forEach((m, idx) => {
        lines.push(
          `${idx + 1}. ${m.isPremiumOnly ? '👑 ' : ''}<b>${escapeHtml(m.title)}</b> — <code>${escapeHtml(
            m.code
          )}</code> | 👁 ${m.viewsCount} | ⭐️ ${m.averageRating || 0}`
        );
      });

      const rows = movies.map((m) => [
        Markup.button.callback(
          `${m.isPremiumOnly ? '👑 ' : '🎬 '}${m.title} (${m.code})`,
          `movie:open:${m.id}`
        ),
      ]);

      await ctx
        .reply(lines.join('\n'), { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) })
        .catch(() => {});
    } catch (err) {
      logger('error', 'top_movies_error', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  }

  bot.hears([t('uz', 'btn_top'), t('ru', 'btn_top')], showTopMovies);
  bot.command('top', showTopMovies);

  // Open movie card by ID
  bot.action(/^movie:open:(\d+)$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    await ctx.answerCbQuery().catch(() => {});
    try {
      const subscribed = await ensureSubscribed(ctx, `mid_${movieId}`);
      if (!subscribed) return;
      const movie = await getMovieById(movieId);
      if (!movie) {
        await ctx.reply(t(lang, 'movie_not_found')).catch(() => {});
        return;
      }
      await sendMovieCard(ctx, movie);
    } catch (err) {
      logger('error', 'movie_open_error', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  });

  // Watch single movie video
  bot.action(/^movie:watch:(\d+)$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    try {
      const subscribed = await ensureSubscribed(ctx, `mid_${movieId}`);
      if (!subscribed) {
        await ctx.answerCbQuery().catch(() => {});
        return;
      }
      const movie = await getMovieById(movieId);
      if (!movie) {
        await ctx.answerCbQuery(t(lang, 'movie_not_found'), { show_alert: true }).catch(() => {});
        return;
      }
      await ctx.answerCbQuery().catch(() => {});
      await sendMovieVideo(ctx, movie, null);
    } catch (err) {
      logger('error', 'movie_watch_error', { error: err.message });
      await ctx.answerCbQuery(t(lang, 'db_error'), { show_alert: true }).catch(() => {});
    }
  });

  // Show parts menu for multi-part movies
  bot.action(/^movie:parts:(\d+)$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    await ctx.answerCbQuery().catch(() => {});
    try {
      const subscribed = await ensureSubscribed(ctx, `mid_${movieId}`);
      if (!subscribed) return;

      const movie = await getMovieById(movieId);
      if (!movie) {
        await ctx.reply(t(lang, 'movie_not_found')).catch(() => {});
        return;
      }
      const parts = await listMovieParts(movieId);
      if (parts.length === 0) {
        await sendMovieVideo(ctx, movie, null);
        return;
      }

      const rows = [];
      for (let i = 0; i < parts.length; i += 2) {
        const pair = parts.slice(i, i + 2).map((p) =>
          Markup.button.callback(
            `▶️ ${p.partNumber}-${t(lang, 'movie_part_label')}${p.title ? ` (${p.title.slice(0, 14)})` : ''}`,
            `movie:part:${movie.id}:${p.id}`
          )
        );
        rows.push(pair);
      }
      rows.push([Markup.button.callback(t(lang, 'btn_back'), `movie:open:${movie.id}`)]);

      await ctx
        .reply(
          `🎞 <b>${escapeHtml(movie.title)}</b> — ${t(lang, 'movie_parts_btn')}:`,
          { parse_mode: 'HTML', ...Markup.inlineKeyboard(rows) }
        )
        .catch(() => {});
    } catch (err) {
      logger('error', 'movie_parts_error', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  });

  // Deliver a specific movie part
  bot.action(/^movie:part:(\d+):(\d+)$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    const partId = Number(ctx.match[2]);
    try {
      const subscribed = await ensureSubscribed(ctx, `mid_${movieId}`);
      if (!subscribed) {
        await ctx.answerCbQuery().catch(() => {});
        return;
      }
      const movie = await getMovieById(movieId);
      if (!movie) {
        await ctx.answerCbQuery(t(lang, 'movie_not_found'), { show_alert: true }).catch(() => {});
        return;
      }
      const part = movie.parts.find((p) => p.id === partId);
      if (!part) {
        await ctx.answerCbQuery(t(lang, 'movie_no_video'), { show_alert: true }).catch(() => {});
        return;
      }
      await ctx.answerCbQuery().catch(() => {});
      await sendMovieVideo(ctx, movie, part);
    } catch (err) {
      logger('error', 'movie_part_send_error', { error: err.message });
      await ctx.answerCbQuery(t(lang, 'db_error'), { show_alert: true }).catch(() => {});
    }
  });

  // Rate movie (1–5 stars)
  bot.action(/^movie:rate:(\d+):([1-5])$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    const score = Number(ctx.match[2]);
    try {
      const user = await upsertUser(ctx.from);
      ctx.state.dbUser = user;
      const result = await rateMovie(user.id, movieId, score);
      await ctx
        .answerCbQuery(`${t(lang, 'movie_rated')}: ${result.score}⭐️ (${result.averageRating}/5)`, {
          show_alert: false,
        })
        .catch(() => {});
    } catch (err) {
      logger('error', 'movie_rate_error', { error: err.message });
      await ctx.answerCbQuery(t(lang, 'db_error'), { show_alert: true }).catch(() => {});
    }
  });

  // Text fallback for searching movie by code or title (runs AFTER admin session handler check)
  bot.on('text', async (ctx, next) => {
    const text = (ctx.message?.text || '').trim();
    if (!text || text.startsWith('/')) return next();

    // Let admin wizard consume message if an active admin session exists
    if (typeof onCheckAdminSession === 'function') {
      const handled = await onCheckAdminSession(ctx);
      if (handled) return;
    }

    // Ignore main menu buttons that might slip through
    const menuLabels = new Set([
      t('uz', 'btn_watch'),
      t('ru', 'btn_watch'),
      t('uz', 'btn_favorites'),
      t('ru', 'btn_favorites'),
      t('uz', 'btn_top'),
      t('ru', 'btn_top'),
      t('uz', 'btn_language'),
      t('ru', 'btn_language'),
      t('uz', 'btn_referral'),
      t('ru', 'btn_referral'),
      t('uz', 'btn_profile'),
      t('ru', 'btn_profile'),
      t('uz', 'btn_admin_panel'),
      t('ru', 'btn_admin_panel'),
    ]);
    if (menuLabels.has(text)) return next();

    try {
      await handleMovieSearchQuery(ctx, text);
    } catch (err) {
      logger('error', 'movie_search_error', { error: err.message });
      await ctx.reply(t(ctx.state?.lang || 'uz', 'db_error')).catch(() => {});
    }
  });

  // Expose helpers for subscription & favorite callbacks
  bot.context.__showTopMovies = showTopMovies;
  bot.context.__openMovieById = async (c, id, opts) => {
    const movie = await getMovieById(id);
    if (movie) await sendMovieCard(c, movie, opts);
  };
  bot.context.__openMovieByCode = handleMovieSearchQuery;
}
