import { Markup } from 'telegraf';
import { t } from '../middleware/language.js';
import { upsertUser } from '../services/userService.js';
import { listUserFavorites, toggleFavorite } from '../services/movieService.js';
import { ensureSubscribed } from './subscription.js';
import { logger } from '../config.js';

export function registerFavoritesHandlers(bot, { onOpenMovieId } = {}) {
  async function showFavorites(ctx, page = 1) {
    const lang = ctx.state?.lang || 'uz';
    try {
      const okSub = await ensureSubscribed(ctx, 'fav');
      if (!okSub) return;

      const user = await upsertUser(ctx.from);
      ctx.state.dbUser = user;
      const result = await listUserFavorites(user.id, { page, pageSize: 8 });

      if (result.items.length === 0) {
        const text = t(lang, 'favorites_empty');
        if (ctx.callbackQuery) {
          await ctx.editMessageText(text).catch(async () => {
            await ctx.reply(text).catch(() => {});
          });
        } else {
          await ctx.reply(text).catch(() => {});
        }
        return;
      }

      const rows = result.items.map((m) => [
        Markup.button.callback(
          `${m.isPremiumOnly ? '👑 ' : '🎬 '}${m.title} (${m.code})`,
          `movie:open:${m.id}`
        ),
      ]);

      const navRow = [];
      if (result.page > 1) {
        navRow.push(Markup.button.callback(t(lang, 'btn_prev'), `fav:list:${result.page - 1}`));
      }
      if (result.page < result.totalPages) {
        navRow.push(Markup.button.callback(t(lang, 'btn_next'), `fav:list:${result.page + 1}`));
      }
      if (navRow.length > 0) rows.push(navRow);

      const text = `${t(lang, 'favorites_title')} (${result.total})`;
      const kb = Markup.inlineKeyboard(rows);

      if (ctx.callbackQuery) {
        await ctx.editMessageText(text, { parse_mode: 'HTML', ...kb }).catch(async () => {
          await ctx.reply(text, { parse_mode: 'HTML', ...kb }).catch(() => {});
        });
      } else {
        await ctx.reply(text, { parse_mode: 'HTML', ...kb }).catch(() => {});
      }
    } catch (err) {
      logger('error', 'favorites_list_error', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  }

  bot.hears([t('uz', 'btn_favorites'), t('ru', 'btn_favorites')], (ctx) => showFavorites(ctx, 1));
  bot.command('favorites', (ctx) => showFavorites(ctx, 1));

  bot.action(/^fav:list:(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showFavorites(ctx, Number(ctx.match[1]));
  });

  bot.action(/^fav:toggle:(\d+)$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const movieId = Number(ctx.match[1]);
    try {
      const user = await upsertUser(ctx.from);
      ctx.state.dbUser = user;
      const { added } = await toggleFavorite(user.id, movieId);

      await ctx
        .answerCbQuery(t(lang, added ? 'movie_added_fav' : 'movie_removed_fav'))
        .catch(() => {});

      if (typeof onOpenMovieId === 'function') {
        await onOpenMovieId(ctx, movieId, { refreshKeyboardOnly: true });
      }
    } catch (err) {
      logger('error', 'favorite_toggle_error', { error: err.message });
      await ctx.answerCbQuery(t(lang, 'db_error'), { show_alert: true }).catch(() => {});
    }
  });

  bot.context.__showFavorites = showFavorites;
}
