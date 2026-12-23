import { config, logger } from '../config.js';
import { prisma } from '../database.js';

export function isRootAdmin(telegramId) {
  try {
    const bigId = BigInt(telegramId);
    return config.adminIds.includes(bigId);
  } catch {
    return false;
  }
}

export async function isAdmin(telegramId) {
  if (!telegramId) return false;
  if (isRootAdmin(telegramId)) return true;
  try {
    const bigId = BigInt(telegramId);
    const found = await prisma.admin.findUnique({ where: { telegramId: bigId } });
    return Boolean(found);
  } catch (err) {
    logger('error', 'admin_check_error', { error: err.message });
    return false;
  }
}

export async function requireAdmin(ctx, next) {
  const tgId = ctx.from?.id;
  const allowed = await isAdmin(tgId);
  if (!allowed) {
    const text =
      ctx.state?.lang === 'ru'
        ? '⛔ У вас нет прав администратора.'
        : '⛔ Sizda administrator huquqi yo‘q.';
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery(text, { show_alert: true }).catch(() => {});
    } else {
      await ctx.reply(text).catch(() => {});
    }
    logger('warn', 'admin_access_denied', { telegramId: String(tgId || '') });
    return;
  }
  ctx.state.isAdmin = true;
  ctx.state.isRootAdmin = isRootAdmin(tgId);
  return next();
}

export async function requireRootAdmin(ctx, next) {
  const tgId = ctx.from?.id;
  if (!tgId || !isRootAdmin(tgId)) {
    const text =
      ctx.state?.lang === 'ru'
        ? '⛔ Это действие доступно только главному администратору.'
        : '⛔ Bu amal faqat asosiy administrator uchun mavjud.';
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery(text, { show_alert: true }).catch(() => {});
    } else {
      await ctx.reply(text).catch(() => {});
    }
    return;
  }
  return next();
}
