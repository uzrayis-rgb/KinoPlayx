import { PrismaClient } from '@prisma/client';
import { config, DEFAULT_CATEGORIES, DEFAULT_SETTINGS, logger } from './config.js';

const globalForPrisma = globalThis;

export const prisma =
  globalForPrisma.__playxPrisma ||
  new PrismaClient({
    log: config.isProd
      ? [{ level: 'error', emit: 'event' }]
      : [
          { level: 'error', emit: 'event' },
          { level: 'warn', emit: 'event' },
        ],
  });

if (!globalForPrisma.__playxPrisma) {
  globalForPrisma.__playxPrisma = prisma;
  prisma.$on?.('error', (e) => {
    logger('error', 'prisma_error', { message: e.message });
  });
  prisma.$on?.('warn', (e) => {
    logger('warn', 'prisma_warn', { message: e.message });
  });
}

export async function connectDatabase() {
  try {
    await prisma.$connect();
    await seedDefaults();
    logger('info', 'database_connected');
  } catch (err) {
    logger('error', 'database_connect_failed', { error: err.message });
    throw err;
  }
}

export async function seedDefaults() {
  // Seed default Uzbek/Russian movie categories idempotently
  for (const cat of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  // Seed default bot settings idempotently
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.botSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }

  // Ensure env-configured root admins exist in admins table
  for (const tgId of config.adminIds) {
    await prisma.admin.upsert({
      where: { telegramId: tgId },
      update: {},
      create: {
        telegramId: tgId,
        role: 'owner',
        note: 'Configured via ADMIN_IDS',
      },
    });
  }
}

export async function disconnectDatabase() {
  try {
    await prisma.$disconnect();
    logger('info', 'database_disconnected');
  } catch (err) {
    logger('warn', 'database_disconnect_warning', { error: err.message });
  }
}

export function serializeBigInt(value) {
  return JSON.stringify(
    value,
    (_key, v) => (typeof v === 'bigint' ? v.toString() : v),
    2
  );
}
