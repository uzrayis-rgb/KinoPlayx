import { Markup } from 'telegraf';
import { t } from '../middleware/language.js';
import { isAdmin } from '../middleware/admin.js';
import { upsertUser, processReferral, clearSession, getSetting } from '../services/userService.js';
import { ensureSubscribed } from './subscription.js';
import { logger } from '../config.js';

export function buildMainMenuKeyboard(lang = 'uz', isAdminUser = false) {
  const rows = [
    [t(lang, 'btn_watch'), t(lang, 'btn_favorites')],
    [t(lang, 'btn_top'), t(lang, 'btn_language')],
    [t(lang, 'btn_referral'), t(lang, 'btn_profile')],
  ];
  if (isAdminUser) {
    rows.push([t(lang, 'btn_admin_panel')]);
  }
  return Markup.keyboard(rows).resize();
}

export async function sendMainMenu(ctx, { customText = null } = {}) {
  const lang = ctx.state?.lang || 'uz';
  const adminFlag = await isAdmin(ctx.from?.id);
  const settingKey = lang === 'ru' ? 'welcome_ru' : 'welcome_uz';
  const welcomeText =
    customText || (await getSetting(settingKey, t(lang, 'welcome_default'))) || t(lang, 'welcome_default');

  await ctx
    .reply(welcomeText, {
      parse_mode: 'HTML',
      ...buildMainMenuKeyboard(lang, adminFlag),
    })
    .catch((err) => {
      logger('warn', 'send_main_menu_failed', { error: err.message });
    });
}

export function registerStartHandlers(bot, { onOpenAdmin, onOpenMovieCode } = {}) {
  bot.start(async (ctx) => {
    try {
      const user = await upsertUser(ctx.from);
      ctx.state.dbUser = user;
      ctx.state.lang = user.language === 'ru' ? 'ru' : 'uz';
      await clearSession(user.id);

      const startPayload = String(ctx.startPayload || '').trim();

      // Admin deep link
      if (startPayload === 'admin' && typeof onOpenAdmin === 'function') {
        await onOpenAdmin(ctx);
        return;
      }

      // Referral deep link: /start ref_CODE
      if (startPayload.startsWith('ref_')) {
        const refCode = startPayload.slice(4).trim();
        const refResult = await processReferral(user, refCode);
        if (refResult.status === 'rewarded') {
          await ctx.reply(t(ctx.state.lang, 'referral_joined_msg')).catch(() => {});
          if (refResult.rewardDays > 0 && refResult.referrer?.telegramId) {
            const refLang = refResult.referrer.language === 'ru' ? 'ru' : 'uz';
            await ctx.telegram
              .sendMessage(
                refResult.referrer.telegramId.toString(),
                t(refLang, 'referral_reward_notify', { days: refResult.rewardDays }),
                { parse_mode: 'HTML' }
              )
              .catch(() => {});
          }
        }
      }

      // Check mandatory subscriptions before proceeding to movie deep-links
      const retryPayload = startPayload.startsWith('movie_') ? startPayload : 'main';
      const subscribed = await ensureSubscribed(ctx, retryPayload);
      if (!subscribed) return;

      // Deep link to a specific movie: /start movie_CODE
      if (startPayload.startsWith('movie_') && typeof onOpenMovieCode === 'function') {
        const movieCode = startPayload.slice(6).trim();
        await onOpenMovieCode(ctx, movieCode);
        return;
      }

      await sendMainMenu(ctx);
    } catch (err) {
      logger('error', 'start_handler_error', { error: err.message });
      await ctx.reply(t(ctx.state?.lang || 'uz', 'db_error')).catch(() => {});
    }
  });

  bot.action('nav:main', async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    if (ctx.state?.dbUser?.id) {
      await clearSession(ctx.state.dbUser.id);
    }
    await ctx.deleteMessage().catch(() => {});
    await sendMainMenu(ctx);
  });

  bot.hears([t('uz', 'btn_back_menu'), t('ru', 'btn_back_menu')], async (ctx) => {
    if (ctx.state?.dbUser?.id) {
      await clearSession(ctx.state.dbUser.id);
    }
    await sendMainMenu(ctx);
  });
}
