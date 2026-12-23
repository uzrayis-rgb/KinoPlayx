import crypto from 'node:crypto';
import { prisma, serializeBigInt } from '../database.js';
import { config, logger } from '../config.js';

export function generateReferralCode(telegramId) {
  const seed = `${telegramId}-${crypto.randomBytes(4).toString('hex')}`;
  return crypto.createHash('sha256').update(seed).digest('hex').slice(0, 10).toUpperCase();
}

export async function upsertUser(tgUser, { preferredLang = null } = {}) {
  const tgId = BigInt(tgUser.id);
  const existing = await prisma.user.findUnique({ where: { telegramId: tgId } });

  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        firstName: tgUser.first_name || existing.firstName || '',
        lastName: tgUser.last_name ?? existing.lastName,
        username: tgUser.username ?? existing.username,
        lastActiveAt: new Date(),
        ...(preferredLang === 'ru' || preferredLang === 'uz' ? { language: preferredLang } : {}),
      },
    });
  }

  let refCode = generateReferralCode(tgUser.id);
  while (await prisma.user.findUnique({ where: { referralCode: refCode } })) {
    refCode = generateReferralCode(`${tgUser.id}-${Date.now()}`);
  }

  const defaultLang =
    preferredLang === 'ru' || preferredLang === 'uz'
      ? preferredLang
      : tgUser.language_code?.startsWith('ru')
      ? 'ru'
      : 'uz';

  return prisma.user.create({
    data: {
      telegramId: tgId,
      firstName: tgUser.first_name || '',
      lastName: tgUser.last_name || null,
      username: tgUser.username || null,
      language: defaultLang,
      referralCode: refCode,
      lastActiveAt: new Date(),
    },
  });
}

export async function getUserByTelegramId(telegramId) {
  try {
    return await prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
    });
  } catch {
    return null;
  }
}

export async function getUserById(id) {
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) return null;
  return prisma.user.findUnique({ where: { id: numId } });
}

export async function setUserLanguage(telegramId, lang) {
  const safeLang = lang === 'ru' ? 'ru' : 'uz';
  return prisma.user.update({
    where: { telegramId: BigInt(telegramId) },
    data: { language: safeLang, lastActiveAt: new Date() },
  });
}

export function isUserPremiumActive(user) {
  if (!user || !user.isPremium) return false;
  if (!user.premiumUntil) return true;
  return new Date(user.premiumUntil).getTime() > Date.now();
}

export async function activatePremium(telegramId, days, { grantedByTg = null, source = 'admin', note = null } = {}) {
  const safeDays = Math.max(1, Math.min(3650, Number(days) || 30));
  const user = await prisma.user.findUnique({ where: { telegramId: BigInt(telegramId) } });
  if (!user) return null;

  const now = new Date();
  const baseDate =
    user.isPremium && user.premiumUntil && new Date(user.premiumUntil) > now
      ? new Date(user.premiumUntil)
      : now;

  const expiresAt = new Date(baseDate.getTime() + safeDays * 24 * 60 * 60 * 1000);

  const [updatedUser, subscription] = await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        isPremium: true,
        premiumUntil: expiresAt,
      },
    }),
    prisma.premiumSubscription.create({
      data: {
        userId: user.id,
        startsAt: now,
        expiresAt,
        isActive: true,
        source,
        grantedByTg: grantedByTg ? BigInt(grantedByTg) : null,
        note: note || null,
      },
    }),
  ]);

  logger('info', 'premium_activated', {
    userId: user.id,
    telegramId: user.telegramId.toString(),
    days: safeDays,
    source,
  });

  return { user: updatedUser, subscription, expiresAt };
}

export async function deactivatePremium(telegramId) {
  const user = await prisma.user.findUnique({ where: { telegramId: BigInt(telegramId) } });
  if (!user) return null;

  const [updatedUser] = await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { isPremium: false, premiumUntil: null },
    }),
    prisma.premiumSubscription.updateMany({
      where: { userId: user.id, isActive: true },
      data: { isActive: false },
    }),
  ]);

  logger('info', 'premium_deactivated', {
    userId: user.id,
    telegramId: user.telegramId.toString(),
  });

  return updatedUser;
}

/**
 * Links a referred user to the referrer, prevents self-referrals & duplicate rewards,
 * and grants configurable premium days to the referrer.
 */
export async function processReferral(referredUser, referralCodeRaw) {
  const code = String(referralCodeRaw || '').trim().toUpperCase();
  if (!code || !referredUser) return { status: 'ignored' };

  // Prevent duplicate referral registration
  if (referredUser.referredById) {
    return { status: 'already_referred' };
  }
  const existingRef = await prisma.referral.findUnique({
    where: { referredId: referredUser.id },
  });
  if (existingRef) {
    return { status: 'already_referred' };
  }

  const referrer = await prisma.user.findUnique({ where: { referralCode: code } });
  if (!referrer) {
    return { status: 'invalid_code' };
  }

  // Prevent self-referral
  if (referrer.id === referredUser.id || referrer.telegramId === referredUser.telegramId) {
    return { status: 'self_referral' };
  }

  const rewardDaysSetting = await getSetting('referral_reward_days', String(config.defaultReferralRewardDays));
  const rewardDays = Math.max(0, Number(rewardDaysSetting) || 0);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: referredUser.id },
      data: { referredById: referrer.id },
    }),
    prisma.referral.create({
      data: {
        referrerId: referrer.id,
        referredId: referredUser.id,
        rewardGranted: rewardDays > 0,
        rewardDays,
      },
    }),
  ]);

  let rewardResult = null;
  if (rewardDays > 0) {
    rewardResult = await activatePremium(referrer.telegramId, rewardDays, {
      source: 'referral',
      note: `Referral reward for user ${referredUser.telegramId.toString()}`,
    });
  }

  logger('info', 'referral_processed', {
    referrerId: referrer.id,
    referredId: referredUser.id,
    rewardDays,
  });

  return {
    status: 'rewarded',
    referrer,
    rewardDays,
    rewardResult,
  };
}

export async function getReferralStats(userId) {
  const uId = Number(userId);
  const [totalInvited, totalRewarded, user] = await Promise.all([
    prisma.referral.count({ where: { referrerId: uId } }),
    prisma.referral.count({ where: { referrerId: uId, rewardGranted: true } }),
    prisma.user.findUnique({ where: { id: uId }, select: { referralCode: true } }),
  ]);

  return {
    referralCode: user?.referralCode || '',
    totalInvited,
    totalRewarded,
  };
}

export async function getUserProfileStats(userId) {
  const uId = Number(userId);
  const [favCount, refCount, viewCount] = await Promise.all([
    prisma.favorite.count({ where: { userId: uId } }),
    prisma.referral.count({ where: { referrerId: uId } }),
    prisma.movieView.count({ where: { userId: uId } }),
  ]);
  return { favCount, refCount, viewCount };
}

export async function getSession(userId) {
  if (!userId) return null;
  return prisma.sessionState.findUnique({ where: { userId: Number(userId) } });
}

export async function setSession(userId, flow, step, data = {}) {
  const uId = Number(userId);
  return prisma.sessionState.upsert({
    where: { userId: uId },
    update: { flow, step, data },
    create: { userId: uId, flow, step, data },
  });
}

export async function clearSession(userId) {
  if (!userId) return;
  try {
    await prisma.sessionState.deleteMany({ where: { userId: Number(userId) } });
  } catch (err) {
    logger('warn', 'clear_session_failed', { error: err.message });
  }
}

/**
 * Deduplicates Telegram updates to avoid double-processing webhooks or retries.
 * Returns true if update is new, false if already processed.
 */
export async function markUpdateProcessed(updateId) {
  if (updateId === undefined || updateId === null) return true;
  const bigId = BigInt(updateId);
  try {
    await prisma.processedUpdate.create({ data: { id: bigId } });
    // Periodically prune old entries so table stays small (1% chance per update)
    if (Math.random() < 0.01) {
      const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
      await prisma.processedUpdate.deleteMany({ where: { createdAt: { lt: cutoff } } }).catch(() => {});
    }
    return true;
  } catch (err) {
    if (err.code === 'P2002') {
      return false;
    }
    logger('warn', 'dedup_check_fallback', { error: err.message });
    return true;
  }
}

export async function getGlobalStats() {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalUsers,
    active24h,
    active7d,
    newUsers24h,
    premiumUsers,
    totalMovies,
    totalChannels,
    activeMandatoryChannels,
    totalViews,
    totalFavorites,
    totalRatings,
    totalReferrals,
    totalAdmins,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { lastActiveAt: { gte: dayAgo } } }),
    prisma.user.count({ where: { lastActiveAt: { gte: weekAgo } } }),
    prisma.user.count({ where: { createdAt: { gte: dayAgo } } }),
    prisma.user.count({
      where: {
        isPremium: true,
        OR: [{ premiumUntil: null }, { premiumUntil: { gt: now } }],
      },
    }),
    prisma.movie.count(),
    prisma.channel.count(),
    prisma.channel.count({ where: { isActive: true, isMandatory: true } }),
    prisma.movieView.count(),
    prisma.favorite.count(),
    prisma.rating.count(),
    prisma.referral.count(),
    prisma.admin.count(),
  ]);

  return {
    totalUsers,
    active24h,
    active7d,
    newUsers24h,
    premiumUsers,
    totalMovies,
    totalChannels,
    activeMandatoryChannels,
    totalViews,
    totalFavorites,
    totalRatings,
    totalReferrals,
    totalAdmins,
  };
}

export async function getRecentUserActivity(limit = 10) {
  return prisma.user.findMany({
    orderBy: { lastActiveAt: 'desc' },
    take: limit,
    select: {
      telegramId: true,
      firstName: true,
      username: true,
      language: true,
      isPremium: true,
      premiumUntil: true,
      totalRequests: true,
      lastActiveAt: true,
    },
  });
}

export async function listUsersPaginated({ page = 1, pageSize = 10, onlyPremium = false } = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(25, Math.max(1, Number(pageSize) || 10));
  const where = onlyPremium
    ? {
        isPremium: true,
        OR: [{ premiumUntil: null }, { premiumUntil: { gt: new Date() } }],
      }
    : {};

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (safePage - 1) * safeSize,
      take: safeSize,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}

export async function getSetting(key, fallback = '') {
  try {
    const row = await prisma.botSetting.findUnique({ where: { key } });
    return row ? row.value : fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key, value) {
  return prisma.botSetting.upsert({
    where: { key },
    update: { value: String(value) },
    create: { key, value: String(value) },
  });
}

export async function getAllSettings() {
  const rows = await prisma.botSetting.findMany({ orderBy: { key: 'asc' } });
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return map;
}

export async function listAdmins() {
  return prisma.admin.findMany({ orderBy: { createdAt: 'asc' } });
}

export async function addAdmin(telegramId, { addedByTg = null, note = null } = {}) {
  const bigId = BigInt(telegramId);
  return prisma.admin.upsert({
    where: { telegramId: bigId },
    update: { note: note ?? undefined },
    create: {
      telegramId: bigId,
      role: 'admin',
      addedByTg: addedByTg ? BigInt(addedByTg) : null,
      note: note || null,
    },
  });
}

export async function removeAdmin(telegramId) {
  const bigId = BigInt(telegramId);
  if (config.adminIds.includes(bigId)) {
    throw new Error('CANNOT_REMOVE_ROOT_ADMIN');
  }
  const existing = await prisma.admin.findUnique({ where: { telegramId: bigId } });
  if (!existing) return null;
  await prisma.admin.delete({ where: { telegramId: bigId } });
  return existing;
}

export async function listBroadcastTargets(target = 'all') {
  const where = { isBlocked: false };
  if (target === 'uz') where.language = 'uz';
  else if (target === 'ru') where.language = 'ru';
  else if (target === 'premium') {
    where.isPremium = true;
    where.OR = [{ premiumUntil: null }, { premiumUntil: { gt: new Date() } }];
  }
  return prisma.user.findMany({
    where,
    select: { id: true, telegramId: true },
  });
}

export async function recordAdvertisement({
  text,
  photoFileId = null,
  buttonText = null,
  buttonUrl = null,
  targetAudience = 'all',
  sentCount = 0,
  failedCount = 0,
  createdByTg,
}) {
  return prisma.advertisement.create({
    data: {
      text: String(text || ''),
      photoFileId,
      buttonText,
      buttonUrl,
      targetAudience,
      sentCount,
      failedCount,
      createdByTg: BigInt(createdByTg),
    },
  });
}

export async function exportDatabaseSnapshot() {
  const [
    users,
    categories,
    movies,
    movieParts,
    channels,
    favorites,
    ratings,
    referrals,
    premiumSubscriptions,
    admins,
    advertisements,
    botSettings,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.category.findMany(),
    prisma.movie.findMany(),
    prisma.moviePart.findMany(),
    prisma.channel.findMany(),
    prisma.favorite.findMany(),
    prisma.rating.findMany(),
    prisma.referral.findMany(),
    prisma.premiumSubscription.findMany(),
    prisma.admin.findMany(),
    prisma.advertisement.findMany(),
    prisma.botSetting.findMany(),
  ]);

  const snapshot = {
    exportedAt: new Date().toISOString(),
    app: 'PLAYX KINO',
    counts: {
      users: users.length,
      categories: categories.length,
      movies: movies.length,
      movieParts: movieParts.length,
      channels: channels.length,
      favorites: favorites.length,
      ratings: ratings.length,
      referrals: referrals.length,
      premiumSubscriptions: premiumSubscriptions.length,
      admins: admins.length,
      advertisements: advertisements.length,
      botSettings: botSettings.length,
    },
    data: {
      users,
      categories,
      movies,
      movieParts,
      channels,
      favorites,
      ratings,
      referrals,
      premiumSubscriptions,
      admins,
      advertisements,
      botSettings,
    },
  };

  return {
    snapshot,
    json: serializeBigInt(snapshot),
  };
}
