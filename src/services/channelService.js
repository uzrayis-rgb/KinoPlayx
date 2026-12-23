import { prisma } from '../database.js';
import { logger } from '../config.js';

/**
 * Parses raw channel input (username, @username, t.me URL, invite link, or numeric chat ID).
 */
export function parseChannelInput(rawInput) {
  const raw = String(rawInput || '').trim();
  if (!raw) {
    return { valid: false, error: 'EMPTY_INPUT' };
  }

  // Numeric channel/group ID (e.g., -1001234567890)
  if (/^-?\d{6,}$/.test(raw)) {
    return {
      valid: true,
      kind: 'id',
      lookup: raw,
      telegramId: raw,
      username: null,
      inviteLink: null,
      isInviteOnly: false,
    };
  }

  // Private invite links: https://t.me/+xxxx or https://t.me/joinchat/xxxx
  const inviteMatch = raw.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/(\+[A-Za-z0-9_-]+|joinchat\/[A-Za-z0-9_-]+)\/?$/i);
  if (inviteMatch) {
    const cleanUrl = `https://t.me/${inviteMatch[1]}`;
    return {
      valid: true,
      kind: 'invite',
      lookup: null,
      telegramId: null,
      username: null,
      inviteLink: cleanUrl,
      isInviteOnly: true,
    };
  }

  // Public t.me/username link
  const publicLinkMatch = raw.match(/^(?:https?:\/\/)?(?:www\.)?(?:t\.me|telegram\.me)\/([A-Za-z][A-Za-z0-9_]{3,})\/?$/i);
  if (publicLinkMatch) {
    const username = publicLinkMatch[1];
    return {
      valid: true,
      kind: 'username',
      lookup: `@${username}`,
      telegramId: null,
      username,
      inviteLink: `https://t.me/${username}`,
      isInviteOnly: false,
    };
  }

  // @username or plain username
  const usernameMatch = raw.match(/^@?([A-Za-z][A-Za-z0-9_]{3,})$/);
  if (usernameMatch) {
    const username = usernameMatch[1];
    return {
      valid: true,
      kind: 'username',
      lookup: `@${username}`,
      telegramId: null,
      username,
      inviteLink: `https://t.me/${username}`,
      isInviteOnly: false,
    };
  }

  return { valid: false, error: 'INVALID_CHANNEL_FORMAT' };
}

/**
 * Inspects a Telegram channel/group via Bot API (getMe, getChat, getChatMember, getChatMemberCount).
 * Never fakes success when Telegram API rejects or the bot lacks access.
 */
export async function detectAndInspectChannel(telegram, rawInput, { forcedType = null, fallbackInviteLink = null } = {}) {
  const parsed = parseChannelInput(rawInput);
  if (!parsed.valid) {
    return {
      ok: false,
      error: parsed.error,
      message:
        parsed.error === 'EMPTY_INPUT'
          ? 'Channel input is empty.'
          : 'Invalid channel format. Send @username, https://t.me/username, invite link, or -100... chat ID.',
    };
  }

  if (parsed.isInviteOnly && !parsed.lookup) {
    return {
      ok: false,
      error: 'PRIVATE_INVITE_NEEDS_ID',
      parsed,
      message:
        'Private invite links cannot be resolved by Telegram Bot API directly. Send the numeric chat ID (e.g. -1001234567890) after adding the bot as admin.',
    };
  }

  try {
    const me = await telegram.getMe();
    const chat = await telegram.getChat(parsed.lookup);

    if (!chat || !['channel', 'supergroup', 'group'].includes(chat.type)) {
      return {
        ok: false,
        error: 'NOT_A_CHANNEL_OR_GROUP',
        message: `Chat type "${chat?.type || 'unknown'}" is not a channel or group.`,
      };
    }

    let botIsAdmin = false;
    let botStatus = 'unknown';
    try {
      const member = await telegram.getChatMember(chat.id, me.id);
      botStatus = member?.status || 'unknown';
      botIsAdmin = ['administrator', 'creator'].includes(botStatus);
    } catch (memberErr) {
      logger('warn', 'channel_bot_member_check_failed', {
        chatId: String(chat.id),
        error: memberErr.message,
      });
    }

    let memberCount = null;
    try {
      memberCount = await telegram.getChatMemberCount(chat.id);
    } catch {
      memberCount = null;
    }

    let detectedType = 'public';
    if (chat.type === 'group' || chat.type === 'supergroup') {
      detectedType = 'group';
    } else if (chat.join_request === true || forcedType === 'join_request') {
      detectedType = 'join_request';
    } else if (!chat.username) {
      detectedType = 'private';
    }

    if (forcedType && ['public', 'private', 'group', 'join_request'].includes(forcedType)) {
      detectedType = forcedType;
    }

    const inviteLink =
      fallbackInviteLink ||
      (chat.username ? `https://t.me/${chat.username}` : chat.invite_link || parsed.inviteLink || '');

    return {
      ok: true,
      channel: {
        telegramId: String(chat.id),
        username: chat.username || null,
        title: chat.title || chat.username || String(chat.id),
        inviteLink,
        type: detectedType,
        botIsAdmin,
        botStatus,
        memberCount,
        chatType: chat.type,
        lastCheckStatus: botIsAdmin ? 'ok' : 'bot_not_admin',
        lastCheckedAt: new Date(),
      },
    };
  } catch (err) {
    logger('warn', 'channel_inspect_failed', { input: rawInput, error: err.message });
    return {
      ok: false,
      error: 'TELEGRAM_API_ERROR',
      message: err.description || err.message || 'Could not access channel via Telegram Bot API.',
    };
  }
}

export async function saveChannel(data) {
  const telegramId = String(data.telegramId || '').trim();
  if (!telegramId) throw new Error('CHANNEL_TELEGRAM_ID_REQUIRED');

  const existing = await prisma.channel.findUnique({ where: { telegramId } });
  const payload = {
    telegramId,
    username: data.username || null,
    title: String(data.title || telegramId).trim(),
    inviteLink: String(data.inviteLink || '').trim(),
    type: ['public', 'private', 'group', 'join_request'].includes(data.type) ? data.type : 'public',
    isMandatory: data.isMandatory !== false,
    isActive: data.isActive !== false,
    botIsAdmin: Boolean(data.botIsAdmin),
    memberCount: typeof data.memberCount === 'number' ? data.memberCount : null,
    lastCheckStatus: data.lastCheckStatus || null,
    lastCheckedAt: data.lastCheckedAt || new Date(),
  };

  if (existing) {
    return {
      channel: await prisma.channel.update({ where: { id: existing.id }, data: payload }),
      updated: true,
    };
  }

  return {
    channel: await prisma.channel.create({ data: payload }),
    updated: false,
  };
}

export async function updateChannel(id, patch) {
  const chId = Number(id);
  const data = {};
  if (patch.title !== undefined) data.title = String(patch.title).trim();
  if (patch.inviteLink !== undefined) data.inviteLink = String(patch.inviteLink).trim();
  if (patch.type !== undefined && ['public', 'private', 'group', 'join_request'].includes(patch.type)) {
    data.type = patch.type;
  }
  if (patch.isMandatory !== undefined) data.isMandatory = Boolean(patch.isMandatory);
  if (patch.isActive !== undefined) data.isActive = Boolean(patch.isActive);
  if (patch.botIsAdmin !== undefined) data.botIsAdmin = Boolean(patch.botIsAdmin);
  if (patch.memberCount !== undefined) data.memberCount = patch.memberCount;
  if (patch.lastCheckStatus !== undefined) data.lastCheckStatus = patch.lastCheckStatus;
  if (patch.lastCheckedAt !== undefined) data.lastCheckedAt = patch.lastCheckedAt;

  return prisma.channel.update({
    where: { id: chId },
    data,
  });
}

export async function toggleChannel(id) {
  const chId = Number(id);
  const existing = await prisma.channel.findUnique({ where: { id: chId } });
  if (!existing) return null;
  return prisma.channel.update({
    where: { id: chId },
    data: { isActive: !existing.isActive },
  });
}

export async function deleteChannel(id) {
  const chId = Number(id);
  const existing = await prisma.channel.findUnique({ where: { id: chId } });
  if (!existing) return null;
  await prisma.channel.delete({ where: { id: chId } });
  return existing;
}

export async function listChannels() {
  return prisma.channel.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
}

export async function listMandatoryActiveChannels() {
  return prisma.channel.findMany({
    where: { isActive: true, isMandatory: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
  });
}

export async function getChannelById(id) {
  return prisma.channel.findUnique({ where: { id: Number(id) } });
}

/**
 * Checks whether a Telegram user has joined all mandatory active channels.
 * Note: For join_request channels without Bot API membership yet, we keep
 * verification strict via getChatMember unless Telegram reports member/admin/creator.
 * Transient API errors on a channel are surfaced separately so we do not silently lie.
 */
export async function checkUserSubscriptions(telegram, userTelegramId) {
  const channels = await listMandatoryActiveChannels();
  if (channels.length === 0) {
    return { ok: true, missing: [], errors: [], total: 0 };
  }

  const missing = [];
  const errors = [];
  const userIdNum = Number(userTelegramId);

  for (const ch of channels) {
    try {
      const member = await telegram.getChatMember(ch.telegramId, userIdNum);
      const status = member?.status;
      const joined =
        status === 'member' ||
        status === 'administrator' ||
        status === 'creator' ||
        (status === 'restricted' && member?.is_member === true);

      if (!joined) {
        missing.push(ch);
      }
    } catch (err) {
      const desc = err.description || err.message || '';
      logger('warn', 'subscription_check_channel_error', {
        channelId: ch.id,
        telegramId: ch.telegramId,
        error: desc,
      });

      // If user is simply not found or bot lacks permissions, record accurately.
      if (/user not found|USER_NOT_PARTICIPANT/i.test(desc)) {
        missing.push(ch);
      } else {
        errors.push({ channel: ch, error: desc });
      }
    }
  }

  return {
    ok: missing.length === 0 && errors.length === 0,
    missing,
    errors,
    total: channels.length,
  };
}
