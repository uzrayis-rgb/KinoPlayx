import { Telegraf } from 'telegraf';
import { config, logger } from './config.js';
import { languageMiddleware, t } from './middleware/language.js';
import { isAdmin } from './middleware/admin.js';
import { getSetting, markUpdateProcessed } from './services/userService.js';
import { registerSubscriptionHandlers } from './handlers/subscription.js';
import { registerStartHandlers, sendMainMenu } from './handlers/start.js';
import { registerUserHandlers } from './handlers/user.js';
import { registerFavoritesHandlers } from './handlers/favorites.js';
import { registerReferralHandlers } from './handlers/referral.js';
import { registerMovieHandlers, handleMovieSearchQuery } from './handlers/movies.js';
import {
  registerAdminHandlers,
  sendAdminPanel,
  handleAdminSessionInput,
} from './handlers/admin.js';

/**
 * Creates and configures the PLAYX KINO Telegraf bot instance.
 * Pure Telegram bot — zero Mini App / Web App buttons or links.
 */
export function createBot(token = config.botToken) {
  if (!token) {
    throw new Error('BOT_TOKEN is required to initialize the Telegram bot.');
  }

  const bot = new Telegraf(token, {
    handlerTimeout: 90_000,
  });

  // Global error handler so a single failing update never crashes the bot process
  bot.catch(async (err, ctx) => {
    logger('error', 'telegraf_unhandled_error', {
      updateId: ctx?.update?.update_id,
      updateType: ctx?.updateType,
      error: err?.message || String(err),
    });
    const lang = ctx?.state?.lang || 'uz';
    if (ctx?.callbackQuery) {
      await ctx.answerCbQuery(t(lang, 'db_error'), { show_alert: true }).catch(() => {});
    } else if (ctx?.chat) {
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  });

  // 1. Update deduplication middleware (prevents duplicate webhook/callback execution)
  bot.use(async (ctx, next) => {
    const updateId = ctx.update?.update_id;
    if (updateId !== undefined) {
      const isNew = await markUpdateProcessed(updateId);
      if (!isNew) {
        logger('debug', 'duplicate_update_skipped', { updateId });
        return;
      }
    }
    return next();
  });

  // 2. Language & DB user context middleware
  bot.use(languageMiddleware);

  // 3. Maintenance mode guard (admins bypass)
  bot.use(async (ctx, next) => {
    const tgId = ctx.from?.id;
    if (!tgId) return next();
    const text = (ctx.message?.text || '').trim();
    if (text.startsWith('/admin')) return next();

    const maintenance = await getSetting('maintenance_mode', 'false');
    if (maintenance === 'true') {
      const adminUser = await isAdmin(tgId);
      if (!adminUser) {
        const lang = ctx.state?.lang || 'uz';
        if (ctx.callbackQuery) {
          await ctx.answerCbQuery(t(lang, 'maintenance'), { show_alert: true }).catch(() => {});
        } else {
          await ctx.reply(t(lang, 'maintenance')).catch(() => {});
        }
        return;
      }
    }
    return next();
  });

  // 4. Register all modular Telegram handlers
  registerSubscriptionHandlers(bot, {
    onVerified: async (ctx, retryPayload) => {
      if (retryPayload === 'top' && typeof ctx.__showTopMovies === 'function') {
        await ctx.__showTopMovies(ctx);
      } else if (retryPayload === 'fav' && typeof ctx.__showFavorites === 'function') {
        await ctx.__showFavorites(ctx, 1);
      } else if (retryPayload === 'ref' && typeof ctx.__showReferral === 'function') {
        await ctx.__showReferral(ctx);
      } else if (retryPayload === 'profile' && typeof ctx.__showProfile === 'function') {
        await ctx.__showProfile(ctx);
      } else if (retryPayload === 'watch') {
        await ctx.reply(t(ctx.state?.lang || 'uz', 'enter_movie_code'), { parse_mode: 'HTML' }).catch(() => {});
      } else if (retryPayload?.startsWith('mid_') && typeof ctx.__openMovieById === 'function') {
        await ctx.__openMovieById(ctx, Number(retryPayload.slice(4)));
      } else if (retryPayload?.startsWith('movie_')) {
        await handleMovieSearchQuery(ctx, retryPayload.slice(6));
      } else {
        await sendMainMenu(ctx);
      }
    },
  });

  registerStartHandlers(bot, {
    onOpenAdmin: sendAdminPanel,
    onOpenMovieCode: handleMovieSearchQuery,
  });

  registerAdminHandlers(bot);

  registerUserHandlers(bot);

  registerFavoritesHandlers(bot, {
    onOpenMovieId: async (ctx, movieId, opts) => {
      if (typeof ctx.__openMovieById === 'function') {
        await ctx.__openMovieById(ctx, movieId, opts);
      }
    },
  });

  registerReferralHandlers(bot);

  registerMovieHandlers(bot, {
    onCheckAdminSession: handleAdminSessionInput,
  });

  return bot;
}

export async function registerBotCommands(bot) {
  try {
    await bot.telegram.setMyCommands([
      { command: 'start', description: 'Botni ishga tushirish / Запустить бота' },
      { command: 'top', description: 'Top kinolar / Топ фильмы' },
      { command: 'favorites', description: 'Sevimlilar / Избранное' },
      { command: 'profile', description: 'Profil / Профиль' },
      { command: 'referral', description: "Do'st taklif qilish / Пригласить друга" },
      { command: 'lang', description: "Tilni o'zgartirish / Сменить язык" },
      { command: 'admin', description: 'Admin panel (faqat adminlar uchun)' },
    ]);
    logger('info', 'bot_commands_registered');
  } catch (err) {
    logger('warn', 'bot_commands_register_failed', { error: err.message });
  }
}
