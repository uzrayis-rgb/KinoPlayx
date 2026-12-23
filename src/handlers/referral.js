import { Markup } from 'telegraf';
import { config, logger } from '../config.js';
import { t } from '../middleware/language.js';
import { upsertUser, getReferralStats, getSetting } from '../services/userService.js';
import { ensureSubscribed } from './subscription.js';

export function registerReferralHandlers(bot) {
  async function showReferral(ctx) {
    const lang = ctx.state?.lang || 'uz';
    try {
      const okSub = await ensureSubscribed(ctx, 'ref');
      if (!okSub) return;

      const user = await upsertUser(ctx.from);
      ctx.state.dbUser = user;

      const stats = await getReferralStats(user.id);
      const rewardDays = Number(await getSetting('referral_reward_days', String(config.defaultReferralRewardDays))) || 0;

      let botUsername = config.botUsername;
      if (!botUsername) {
        try {
          const me = await ctx.telegram.getMe();
          botUsername = me.username || '';
        } catch {
          botUsername = '';
        }
      }

      const refLink = botUsername
        ? `https://t.me/${botUsername}?start=ref_${stats.referralCode}`
        : `/start ref_${stats.referralCode}`;

      const rewardLine =
        rewardDays > 0
          ? lang === 'ru'
            ? `\n🎁 Награда за каждого друга: <b>${rewardDays} дн. Premium</b>`
            : `\n🎁 Har bir do‘stingiz uchun mukofot: <b>${rewardDays} kun Premium</b>`
          : '';

      const text = [
        t(lang, 'referral_title'),
        '',
        t(lang, 'referral_desc'),
        `<code>${refLink}</code>`,
        rewardLine,
        '',
        `👥 ${t(lang, 'referral_invited')}: <b>${stats.totalInvited}</b>`,
        `🎁 ${t(lang, 'referral_rewarded')}: <b>${stats.totalRewarded}</b>`,
      ]
        .filter((l) => l !== '')
        .join('\n');

      const shareText =
        lang === 'ru'
          ? 'Смотрите лучшие фильмы бесплатно в PLAYX KINO!'
          : "Eng sara kinolarni PLAYX KINO botida bepul tomosha qiling!";

      const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(refLink)}&text=${encodeURIComponent(
        shareText
      )}`;

      const kb = Markup.inlineKeyboard([
        [
          Markup.button.url(
            lang === 'ru' ? '📤 Поделиться ссылкой' : '📤 Havolani ulashish',
            shareUrl
          ),
        ],
      ]);

      if (ctx.callbackQuery) {
        await ctx.editMessageText(text, { parse_mode: 'HTML', ...kb }).catch(async () => {
          await ctx.reply(text, { parse_mode: 'HTML', ...kb }).catch(() => {});
        });
      } else {
        await ctx.reply(text, { parse_mode: 'HTML', ...kb }).catch(() => {});
      }
    } catch (err) {
      logger('error', 'referral_handler_error', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  }

  bot.hears([t('uz', 'btn_referral'), t('ru', 'btn_referral')], showReferral);
  bot.command('referral', showReferral);
  bot.action('ref:open', async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showReferral(ctx);
  });

  bot.context.__showReferral = showReferral;
}
