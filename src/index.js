import crypto from 'node:crypto';
import http from 'node:http';
import { config, logger, validateStartupConfig } from './config.js';
import { connectDatabase, disconnectDatabase } from './database.js';
import { createBot, registerBotCommands } from './bot.js';

function verifyWebhookSecret(received, expected) {
  if (!expected) return true;
  if (!received) return false;
  const a = Buffer.from(String(received));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function startHealthAndWebhookServer(bot, { enableWebhook = false } = {}) {
  const webhookPath = '/telegram/webhook';

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && (urlPath === '/' || urlPath === '/health')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'PLAYX-KINO-BOT',
          mode: enableWebhook ? 'webhook' : 'polling',
          uptimeSec: Math.round(process.uptime()),
        })
      );
      return;
    }

    if (enableWebhook && req.method === 'POST' && urlPath === webhookPath) {
      const secretHeader = req.headers['x-telegram-bot-api-secret-token'];
      if (!verifyWebhookSecret(secretHeader, config.webhookSecret)) {
        logger('warn', 'webhook_secret_mismatch');
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
        return;
      }

      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', async () => {
        try {
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const update = JSON.parse(rawBody || '{}');
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          await bot.handleUpdate(update);
        } catch (err) {
          logger('error', 'webhook_update_error', { error: err.message });
          if (!res.headersSent) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false }));
          }
        }
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  await new Promise((resolve) => server.listen(config.port, '0.0.0.0', resolve));
  logger('info', 'http_server_started', { port: config.port, webhook: enableWebhook });
  return { server, webhookPath };
}

async function bootstrap() {
  validateStartupConfig({ requireToken: true, requireDb: true });

  await connectDatabase();

  const bot = createBot(config.botToken);
  await registerBotCommands(bot);

  const canUseWebhook =
    config.botMode === 'webhook' ||
    (config.botMode === 'auto' && Boolean(config.webhookUrl && config.webhookUrl.startsWith('https://')));

  const { server, webhookPath } = await startHealthAndWebhookServer(bot, {
    enableWebhook: canUseWebhook,
  });

  if (canUseWebhook) {
    if (!config.webhookUrl.startsWith('https://')) {
      throw new Error('WEBHOOK_URL must start with https:// when BOT_MODE=webhook');
    }
    const fullWebhookUrl = `${config.webhookUrl}${webhookPath}`;
    await bot.telegram.setWebhook(fullWebhookUrl, {
      secret_token: config.webhookSecret || undefined,
      drop_pending_updates: false,
    });
    logger('info', 'bot_started_webhook', { webhookUrl: fullWebhookUrl });
  } else {
    // Clear any leftover webhook so polling never collides with 409 Conflict
    await bot.telegram.deleteWebhook({ drop_pending_updates: false }).catch((err) => {
      logger('warn', 'delete_webhook_warning', { error: err.message });
    });
    await bot.launch({ dropPendingUpdates: false });
    logger('info', 'bot_started_polling');
  }

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger('info', 'shutdown_initiated', { signal });

    try {
      if (!canUseWebhook) {
        bot.stop(signal);
      }
    } catch (err) {
      logger('warn', 'bot_stop_warning', { error: err.message });
    }

    await new Promise((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
    logger('info', 'shutdown_complete');
    process.exit(0);
  }

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger('error', 'unhandled_rejection', { error: String(reason) });
  });
  process.on('uncaughtException', (err) => {
    logger('error', 'uncaught_exception', { error: err.message });
  });
}

bootstrap().catch((err) => {
  logger('error', 'fatal_startup_error', { error: err.message });
  process.exit(1);
});
