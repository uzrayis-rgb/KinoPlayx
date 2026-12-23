import { Markup } from 'telegraf';
import { checkUserSubscriptions } from '../services/channelService.js';
import { t, escapeHtml } from '../middleware/language.js';

export function buildSubscriptionKeyboard(channels, lang = 'uz', retryPayload = 'main') {
  const rows = [];
  for (const ch of channels) {
    if (ch.inviteLink && /^https?:\/\//i.test(ch.inviteLink)) {
      rows.push([Markup.button.url(`${t(lang, 'sub_btn_join')} — ${ch.title}`, ch.inviteLink)]);
    }
  }
  const safeRetry = String(retryPayload || 'main').slice(0, 48);
  rows.push([Markup.button.callback(t(lang, 'sub_btn_check'), `sub:check:${safeRetry}`)]);
  return Markup.inlineKeyboard(rows);
}

/**
 * Verifies mandatory channel subscriptions.
 * If the user is subscribed to all mandatory active channels, returns true.
 * Otherwise sends the subscription prompt and returns false.
 */
export async function ensureSubscribed(ctx, retryPayload = 'main') {
  const lang = ctx.state?.lang || 'uz';
  const userId = ctx.from?.id;
  if (!userId) return false;

  const result = await checkUserSubscriptions(ctx.telegram, userId);
  if (result.ok) return true;

  const channelsToShow =
    result.missing.length > 0 ? result.missing : result.errors.map((e) => e.channel);

  const lines = [t(lang, 'sub_required_title'), ''];
  channelsToShow.forEach((ch, idx) => {
    const typeLabel =
      ch.type === 'join_request'
        ? lang === 'ru'
          ? ' (заявка)'
          : " (so'rov)"
        : ch.type === 'private'
        ? lang === 'ru'
          ? ' (закрытый)'
          : ' (yopiq)'
        : '';
    lines.push(`${idx + 1}. <b>${escapeHtml(ch.title)}</b>${typeLabel}`);
  });

  if (result.errors.length > 0) {
    lines.push('', `<i>${t(lang, 'sub_error')}</i>`);
  }

  const keyboard = buildSubscriptionKeyboard(channelsToShow, lang, retryPayload);
  const text = lines.join('\n');

  if (ctx.callbackQuery) {
    try {
      await ctx.editMessageText(text, { parse_mode: 'HTML', ...keyboard });
    } catch {
      await ctx.reply(text, { parse_mode: 'HTML', ...keyboard }).catch(() => {});
    }
  } else {
    await ctx.reply(text, { parse_mode: 'HTML', ...keyboard }).catch(() => {});
  }
  return false;
}

export function registerSubscriptionHandlers(bot, { onVerified } = {}) {
  bot.action(/^sub:check:(.+)$/, async (ctx) => {
    const lang = ctx.state?.lang || 'uz';
    const retryPayload = ctx.match[1] || 'main';
    const userId = ctx.from?.id;
    if (!userId) {
      await ctx.answerCbQuery().catch(() => {});
      return;
    }

    const result = await checkUserSubscriptions(ctx.telegram, userId);
    if (!result.ok) {
      const alertText =
        result.errors.length > 0 && result.missing.length === 0
          ? t(lang, 'sub_error')
          : t(lang, 'sub_still_missing');
      await ctx.answerCbQuery(alertText, { show_alert: true }).catch(() => {});

      const channelsToShow =
        result.missing.length > 0 ? result.missing : result.errors.map((e) => e.channel);
      const keyboard = buildSubscriptionKeyboard(channelsToShow, lang, retryPayload);
      const lines = [t(lang, 'sub_required_title'), ''];
      channelsToShow.forEach((ch, idx) => {
        lines.push(`${idx + 1}. <b>${escapeHtml(ch.title)}</b>`);
      });
      await ctx
        .editMessageText(lines.join('\n'), { parse_mode: 'HTML', ...keyboard })
        .catch(() => {});
      return;
    }

    await ctx.answerCbQuery(t(lang, 'sub_verified'), { show_alert: false }).catch(() => {});
    await ctx.deleteMessage().catch(() => {});

    if (typeof onVerified === 'function') {
      await onVerified(ctx, retryPayload);
    } else {
      await ctx.reply(t(lang, 'sub_verified')).catch(() => {});
    }
  });
}
