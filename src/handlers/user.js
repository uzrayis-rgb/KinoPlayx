import { Markup } from 'telegraf';
import { t, escapeHtml } from '../middleware/language.js';
import {
  upsertUser,
  setUserLanguage,
  isUserPremiumActive,
  getUserProfileStats,
  clearSession,
} from '../services/userService.js';
import { sendMainMenu } from './start.js';
import { ensureSubscribed } from './subscription.js';
import { logger } from '../config.js';

function formatDate(date, lang = 'uz') {
  if (!date) return '—';
  try {
    return new Date(date).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return new Date(date).toISOString().slice(0, 10);
  }
}

export function buildLanguageKeyboard() {
  return Markup.inlineKeyboard([
    [
      Markup.button.callback("🇺🇿 O'zbekcha", 'lang:set:uz'),
      Markup.button.callback('🇷🇺 Русский', 'lang:set:ru'),
    ],
  ]);
}

export function registerUserHandlers(bot) {
  // Language selection menu
  bot.hears([t('uz', 'btn_language'), t('ru', 'btn_language')], async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.reply(t(lang, 'choose_language'), buildLanguageKeyboard()).catch(() => {});
  });

  bot.command('lang', async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    await ctx.reply(t(lang, 'choose_language'), buildLanguageKeyboard()).catch(() => {});
  });

  bot.action(/^lang:set:(uz|ru)$/, async (ctx) => {
    const newLang = ctx.match[1];
    try {
      await upsertUser(ctx.from);
      const updated = await setUserLanguage(ctx.from.id, newLang);
      ctx.state.dbUser = updated;
      ctx.state.lang = newLang;
      await clearSession(updated.id);

      const confirmKey = newLang === 'ru' ? 'lang_saved_ru' : 'lang_saved_uz';
      await ctx.answerCbQuery(t(newLang, confirmKey)).catch(() => {});
      await ctx.deleteMessage().catch(() => {});
      await sendMainMenu(ctx, { customText: t(newLang, confirmKey) });
    } catch (err) {
      logger('error', 'language_switch_failed', { error: err.message });
      await ctx.answerCbQuery(t(ctx.state?.lang || 'uz', 'db_error'), { show_alert: true }).catch(() => {});
    }
  });

  // Profile screen
  async function showProfile(ctx) {
    const lang = ctx.state?.lang || 'uz';
    try {
      const okSub = await ensureSubscribed(ctx, 'profile');
      if (!okSub) return;

      const user = await upsertUser(ctx.from);
      ctx.state.dbUser = user;
      const stats = await getUserProfileStats(user.id);
      const premiumActive = isUserPremiumActive(user);

      const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || '—';
      const lines = [
        t(lang, 'profile_title'),
        '',
        `${t(lang, 'profile_id')}: <code>${user.telegramId.toString()}</code>`,
        `${t(lang, 'profile_name')}: <b>${escapeHtml(fullName)}</b>`,
        `${t(lang, 'profile_lang')}: ${user.language === 'ru' ? '🇷🇺 Русский' : "🇺🇿 O'zbekcha"}`,
        `${t(lang, 'profile_status')}: <b>${
          premiumActive ? `👑 ${t(lang, 'profile_premium')}` : t(lang, 'profile_free')
        }</b>`,
      ];

      if (premiumActive && user.premiumUntil) {
        lines.push(`${t(lang, 'profile_until')}: <code>${formatDate(user.premiumUntil, lang)}</code>`);
      }

      lines.push(
        '',
        `${t(lang, 'profile_favs')}: <b>${stats.favCount}</b>`,
        `${t(lang, 'profile_refs')}: <b>${stats.refCount}</b>`,
        `${t(lang, 'profile_views')}: <b>${stats.viewCount}</b>`
      );

      const kb = Markup.inlineKeyboard([
        [Markup.button.callback(t(lang, 'btn_favorites'), 'fav:list:1')],
        [Markup.button.callback(t(lang, 'btn_referral'), 'ref:open')],
        [Markup.button.callback(t(lang, 'btn_language'), 'lang:open')],
      ]);

      if (ctx.callbackQuery) {
        await ctx.editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(async () => {
          await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(() => {});
        });
      } else {
        await ctx.reply(lines.join('\n'), { parse_mode: 'HTML', ...kb }).catch(() => {});
      }
    } catch (err) {
      logger('error', 'profile_handler_error', { error: err.message });
      await ctx.reply(t(lang, 'db_error')).catch(() => {});
    }
  }

  bot.hears([t('uz', 'btn_profile'), t('ru', 'btn_profile')], showProfile);
  bot.command('profile', showProfile);
  bot.action('profile:open', async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    await showProfile(ctx);
  });

  bot.action('lang:open', async (ctx) => {
    await ctx.answerCbQuery().catch(() => {});
    const lang = ctx.state?.lang || 'uz';
    await ctx.reply(t(lang, 'choose_language'), buildLanguageKeyboard()).catch(() => {});
  });

  // Expose helper for subscription callback
  bot.context.__showProfile = showProfile;
}
