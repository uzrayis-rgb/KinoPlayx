import fs from 'fs';
import path from 'path';
import type { Firestore } from 'firebase-admin/firestore';

export type BotLang = 'uz' | 'ru';

export interface BotUserRatingEntry {
  stars: number;
  updatedAt: string;
}

export interface BotSearchHistoryItem {
  query: string;
  searchType: 'title' | 'code';
  createdAt: string;
}

export interface ViewingHistoryItem {
  movieId: string;
  watchedAt: string;
}

export interface BotUserRecord {
  telegramId: string;
  chatId: number;
  firstName: string;
  lastName: string;
  username: string;
  language: BotLang;
  hasSelectedLanguage: boolean;
  favoriteMovieIds: string[];
  viewingHistory?: ViewingHistoryItem[];
  referredBy: string;
  referralCount: number;
  isVerifiedMember: boolean;
  lastSubscribedOkAt: string;
  lastSubscriptionCheckAt?: string;
  isPremium?: boolean;
  premiumUntil?: string;
  ratings?: Record<string, BotUserRatingEntry>;
  searchHistory?: BotSearchHistoryItem[];
  startCount: number;
  searchCount: number;
  joinedAt: string;
  lastSeenAt: string;
  updatedAt: string;
}

export interface PendingJoinRequestRecord {
  channelId: string;
  channelUsername?: string;
  userId: number;
  inviteLink?: string;
  requestedAt: string;
}

export interface BotAdminRecord {
  telegramId: string;
  addedBy: number;
  addedAt: string;
}

export interface AdminSessionRecord {
  flow:
    | 'add_movie'
    | 'edit_movie'
    | 'search_movie'
    | 'add_category'
    | 'edit_category'
    | 'connect_channel'
    | 'add_movie_channel'
    | 'edit_movie_channel'
    | 'add_channel'
    | 'edit_channel'
    | 'add_admin'
    | 'search_user'
    | 'broadcast'
    | 'add_banner'
    | 'edit_banner'
    | 'edit_setting';
  step: string;
  data: Record<string, unknown>;
  updatedAt: string;
}

export interface UserSessionRecord {
  flow: 'search';
  updatedAt: string;
}

interface PersistedState {
  users: Record<string, BotUserRecord>;
  processedUpdateIds: number[];
  pendingJoinRequests?: Record<string, PendingJoinRequestRecord>;
  botAdmins?: Record<string, BotAdminRecord>;
  adminSessions?: Record<string, AdminSessionRecord>;
  userSessions?: Record<string, UserSessionRecord>;
}

const MAX_PROCESSED_IDS = 2000;
const MAX_FAVORITES = 100;

export class BotStore {
  private readonly filePath: string;
  private readonly firestore: Firestore | null;
  private state: PersistedState = { users: {}, processedUpdateIds: [] };
  private readonly processedSet = new Set<number>();
  private writeChain: Promise<void> = Promise.resolve();

  constructor(options?: { dataDir?: string; firestore?: Firestore | null }) {
    const dir = path.resolve(options?.dataDir || process.env.BOT_DATA_DIR || './data');
    this.filePath = path.join(dir, 'telegram_bot_state.json');
    this.firestore = options?.firestore || null;
    this.loadFromDisk();
  }

  public getStorageMode(): 'firestore-admin+disk' | 'disk' {
    return this.firestore ? 'firestore-admin+disk' : 'disk';
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) {
        return;
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && typeof parsed === 'object') {
        this.state = {
          users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
          processedUpdateIds: Array.isArray(parsed.processedUpdateIds)
            ? parsed.processedUpdateIds.slice(-MAX_PROCESSED_IDS)
            : [],
          pendingJoinRequests:
            parsed.pendingJoinRequests && typeof parsed.pendingJoinRequests === 'object'
              ? parsed.pendingJoinRequests
              : {},
          botAdmins:
            parsed.botAdmins && typeof parsed.botAdmins === 'object'
              ? parsed.botAdmins
              : {},
          adminSessions:
            parsed.adminSessions && typeof parsed.adminSessions === 'object'
              ? parsed.adminSessions
              : {},
          userSessions:
            parsed.userSessions && typeof parsed.userSessions === 'object'
              ? parsed.userSessions
              : {},
        };
        for (const id of this.state.processedUpdateIds) {
          if (typeof id === 'number') this.processedSet.add(id);
        }
      }
    } catch (err) {
      console.error('[PLAYX-BOT] Failed to read disk state; starting with clean memory state:', (err as Error).message);
      this.state = { users: {}, processedUpdateIds: [], pendingJoinRequests: {} };
    }
  }

  private persistDisk(): Promise<void> {
    this.writeChain = this.writeChain
      .then(async () => {
        const dir = path.dirname(this.filePath);
        if (!fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
        const tmpPath = `${this.filePath}.tmp`;
        fs.writeFileSync(tmpPath, JSON.stringify(this.state), 'utf8');
        fs.renameSync(tmpPath, this.filePath);
      })
      .catch((err) => {
        console.error('[PLAYX-BOT] Failed to persist disk state:', (err as Error).message);
      });
    return this.writeChain;
  }

  public hasProcessedUpdate(updateId: number): boolean {
    return this.processedSet.has(updateId);
  }

  public async markUpdateProcessed(updateId: number): Promise<boolean> {
    if (this.processedSet.has(updateId)) {
      return false;
    }
    this.processedSet.add(updateId);
    this.state.processedUpdateIds.push(updateId);
    if (this.state.processedUpdateIds.length > MAX_PROCESSED_IDS) {
      const removed = this.state.processedUpdateIds.shift();
      if (removed !== undefined) this.processedSet.delete(removed);
    }
    void this.persistDisk();
    return true;
  }

  public async getUser(telegramUserId: number): Promise<BotUserRecord | null> {
    const key = String(telegramUserId);
    if (this.firestore) {
      try {
        const snap = await this.firestore.collection('telegram_users').doc(key).get();
        if (snap.exists) {
          const data = snap.data() as BotUserRecord;
          this.state.users[key] = data;
          return data;
        }
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore getUser error (using disk fallback):', (err as Error).message);
      }
    }
    return this.state.users[key] || null;
  }

  private async saveUser(record: BotUserRecord): Promise<BotUserRecord> {
    this.state.users[record.telegramId] = record;
    await this.persistDisk();
    if (this.firestore) {
      try {
        await this.firestore.collection('telegram_users').doc(record.telegramId).set(record, { merge: true });
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore saveUser error:', (err as Error).message);
      }
    }
    return record;
  }

  public async upsertUserOnActivity(input: {
    telegramUserId: number;
    chatId: number;
    firstName?: string;
    lastName?: string;
    username?: string;
    languageCode?: string;
    isStartCommand?: boolean;
    referralParam?: string;
  }): Promise<{ user: BotUserRecord; isNew: boolean }> {
    const key = String(input.telegramUserId);
    const existing = await this.getUser(input.telegramUserId);
    const now = new Date().toISOString();

    if (!existing) {
      const detectedLang: BotLang = input.languageCode?.toLowerCase().startsWith('ru') ? 'ru' : 'uz';
      const safeRef =
        input.referralParam &&
        input.referralParam !== key &&
        /^[a-zA-Z0-9_\-]{3,40}$/.test(input.referralParam)
          ? input.referralParam
          : '';

      const newUser: BotUserRecord = {
        telegramId: key,
        chatId: input.chatId,
        firstName: (input.firstName || '').slice(0, 100),
        lastName: (input.lastName || '').slice(0, 100),
        username: (input.username || '').slice(0, 64),
        language: detectedLang,
        hasSelectedLanguage: false,
        favoriteMovieIds: [],
        referredBy: safeRef,
        referralCount: 0,
        isVerifiedMember: false,
        lastSubscribedOkAt: '',
        startCount: input.isStartCommand ? 1 : 0,
        searchCount: 0,
        joinedAt: now,
        lastSeenAt: now,
        updatedAt: now,
      };
      await this.saveUser(newUser);

      // Increment referrer count if referrer is another registered Telegram user
      if (safeRef && this.state.users[safeRef]) {
        const referrer = this.state.users[safeRef];
        referrer.referralCount = (referrer.referralCount || 0) + 1;
        referrer.updatedAt = now;
        await this.saveUser(referrer);
      }

      return { user: newUser, isNew: true };
    }

    // Returning user: update profile metadata WITHOUT overwriting language, favorites, joinedAt, or referral history
    const updated: BotUserRecord = {
      ...existing,
      chatId: input.chatId,
      firstName: (input.firstName ?? existing.firstName).slice(0, 100),
      lastName: (input.lastName ?? existing.lastName).slice(0, 100),
      username: (input.username ?? existing.username).slice(0, 64),
      startCount: existing.startCount + (input.isStartCommand ? 1 : 0),
      lastSeenAt: now,
      updatedAt: now,
    };
    await this.saveUser(updated);
    return { user: updated, isNew: false };
  }

  public async setLanguage(telegramUserId: number, language: BotLang): Promise<BotUserRecord | null> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return null;
    const now = new Date().toISOString();
    return this.saveUser({
      ...existing,
      language,
      hasSelectedLanguage: true,
      lastSeenAt: now,
      updatedAt: now,
    });
  }

  public async setSubscriptionStatus(telegramUserId: number, isVerified: boolean): Promise<BotUserRecord | null> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return null;
    const now = new Date().toISOString();
    return this.saveUser({
      ...existing,
      isVerifiedMember: isVerified,
      lastSubscribedOkAt: isVerified ? now : existing.lastSubscribedOkAt,
      lastSubscriptionCheckAt: now,
      lastSeenAt: now,
      updatedAt: now,
    });
  }

  public async setUserRating(
    telegramUserId: number,
    movieId: string,
    stars: number
  ): Promise<BotUserRecord | null> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return null;
    const clamped = Math.max(1, Math.min(5, Math.round(stars)));
    const now = new Date().toISOString();
    const nextRatings = {
      ...(existing.ratings || {}),
      [movieId]: { stars: clamped, updatedAt: now },
    };
    return this.saveUser({
      ...existing,
      ratings: nextRatings,
      lastSeenAt: now,
      updatedAt: now,
    });
  }

  public async setPremiumStatus(
    telegramUserId: number,
    isPremium: boolean,
    premiumUntil?: string
  ): Promise<BotUserRecord | null> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return null;
    const now = new Date().toISOString();
    return this.saveUser({
      ...existing,
      isPremium,
      premiumUntil: isPremium ? premiumUntil || '' : '',
      updatedAt: now,
    });
  }

  public async addSearchHistory(
    telegramUserId: number,
    query: string,
    searchType: 'title' | 'code'
  ): Promise<void> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return;
    const now = new Date().toISOString();
    const next = [
      { query: query.trim().slice(0, 120), searchType, createdAt: now },
      ...(existing.searchHistory || []),
    ].slice(0, 30);
    await this.saveUser({
      ...existing,
      searchHistory: next,
      searchCount: (existing.searchCount || 0) + 1,
      lastSeenAt: now,
      updatedAt: now,
    });
  }

  public async addFavorite(telegramUserId: number, movieId: string): Promise<BotUserRecord | null> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return null;
    const next = existing.favoriteMovieIds.includes(movieId)
      ? existing.favoriteMovieIds
      : [movieId, ...existing.favoriteMovieIds].slice(0, MAX_FAVORITES);
    return this.saveUser({
      ...existing,
      favoriteMovieIds: next,
      updatedAt: new Date().toISOString(),
    });
  }

  public async removeFavorite(telegramUserId: number, movieId: string): Promise<BotUserRecord | null> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return null;
    return this.saveUser({
      ...existing,
      favoriteMovieIds: existing.favoriteMovieIds.filter((id) => id !== movieId),
      updatedAt: new Date().toISOString(),
    });
  }

  public async recordViewingHistory(
    telegramUserId: number,
    movieId: string
  ): Promise<ViewingHistoryItem[]> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return [];
    const now = new Date().toISOString();
    const filtered = (existing.viewingHistory || []).filter((item) => item.movieId !== movieId);
    const next: ViewingHistoryItem[] = [{ movieId, watchedAt: now }, ...filtered].slice(0, 30);
    await this.saveUser({
      ...existing,
      viewingHistory: next,
      lastSeenAt: now,
      updatedAt: now,
    });
    return next;
  }

  public async incrementSearchCount(telegramUserId: number): Promise<void> {
    const existing = await this.getUser(telegramUserId);
    if (!existing) return;
    await this.saveUser({
      ...existing,
      searchCount: (existing.searchCount || 0) + 1,
      lastSeenAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  public async listUsers(limit = 200): Promise<BotUserRecord[]> {
    if (this.firestore) {
      try {
        const snap = await this.firestore
          .collection('telegram_users')
          .orderBy('lastSeenAt', 'desc')
          .limit(limit)
          .get();
        return snap.docs.map((d) => d.data() as BotUserRecord);
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore listUsers error:', (err as Error).message);
      }
    }
    return Object.values(this.state.users)
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt))
      .slice(0, limit);
  }

  private joinRequestKey(channelId: string, userId: number): string {
    return `${channelId.trim().toLowerCase()}:${userId}`;
  }

  private joinRequestDocId(channelId: string, userId: number): string {
    const safeChannel = channelId.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    return `${safeChannel}_${userId}`.slice(0, 128);
  }

  public async recordJoinRequest(input: {
    channelId: string;
    channelUsername?: string;
    userId: number;
    inviteLink?: string;
  }): Promise<void> {
    if (!this.state.pendingJoinRequests) {
      this.state.pendingJoinRequests = {};
    }
    const cleanChannelId = input.channelId.trim();
    const cleanUsername = (input.channelUsername || '').trim().replace(/^@/, '').toLowerCase();
    const record: PendingJoinRequestRecord = {
      channelId: cleanChannelId,
      ...(cleanUsername ? { channelUsername: cleanUsername } : {}),
      userId: input.userId,
      ...(input.inviteLink ? { inviteLink: input.inviteLink.slice(0, 300) } : {}),
      requestedAt: new Date().toISOString(),
    };
    this.state.pendingJoinRequests[this.joinRequestKey(cleanChannelId, input.userId)] = record;
    await this.persistDisk();

    if (this.firestore) {
      try {
        await this.firestore
          .collection('telegram_join_requests')
          .doc(this.joinRequestDocId(cleanChannelId, input.userId))
          .set(record, { merge: true });
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore recordJoinRequest error:', (err as Error).message);
      }
    }
  }

  public async clearJoinRequest(channelId: string, userId: number, channelUsername?: string): Promise<void> {
    if (!this.state.pendingJoinRequests) return;
    let changed = false;
    const primaryKey = this.joinRequestKey(channelId, userId);
    if (this.state.pendingJoinRequests[primaryKey]) {
      delete this.state.pendingJoinRequests[primaryKey];
      changed = true;
    }
    const cleanUser = (channelUsername || '').trim().replace(/^@/, '').toLowerCase();
    if (cleanUser) {
      for (const [k, rec] of Object.entries(this.state.pendingJoinRequests)) {
        if (rec.userId === userId && rec.channelUsername === cleanUser) {
          delete this.state.pendingJoinRequests[k];
          changed = true;
        }
      }
    }
    if (changed) {
      await this.persistDisk();
    }
    if (this.firestore) {
      try {
        await this.firestore
          .collection('telegram_join_requests')
          .doc(this.joinRequestDocId(channelId, userId))
          .delete();
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore clearJoinRequest error:', (err as Error).message);
      }
    }
  }

  public async hasPendingJoinRequest(
    channelId: string,
    userId: number,
    channelUsername?: string
  ): Promise<boolean> {
    const cleanChannelId = channelId.trim().toLowerCase();
    const cleanUser = (channelUsername || '').trim().replace(/^@/, '').toLowerCase();
    const map = this.state.pendingJoinRequests || {};

    if (map[this.joinRequestKey(cleanChannelId, userId)]) {
      return true;
    }
    for (const rec of Object.values(map)) {
      if (rec.userId !== userId) continue;
      if (rec.channelId.trim().toLowerCase() === cleanChannelId) return true;
      if (cleanUser && rec.channelUsername === cleanUser) return true;
      if (cleanChannelId.startsWith('@') && rec.channelUsername === cleanChannelId.slice(1)) return true;
    }

    if (this.firestore) {
      try {
        const snap = await this.firestore
          .collection('telegram_join_requests')
          .doc(this.joinRequestDocId(channelId, userId))
          .get();
        if (snap.exists) {
          const data = snap.data() as PendingJoinRequestRecord;
          if (!this.state.pendingJoinRequests) this.state.pendingJoinRequests = {};
          this.state.pendingJoinRequests[this.joinRequestKey(channelId, userId)] = data;
          return true;
        }
        if (cleanUser || cleanChannelId.startsWith('@')) {
          const targetUser = cleanUser || cleanChannelId.slice(1);
          const qSnap = await this.firestore
            .collection('telegram_join_requests')
            .where('userId', '==', userId)
            .where('channelUsername', '==', targetUser)
            .limit(1)
            .get();
          if (!qSnap.empty) return true;
        }
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore hasPendingJoinRequest error:', (err as Error).message);
      }
    }
    return false;
  }

  public async getPendingJoinRequestCount(): Promise<number> {
    if (this.firestore) {
      try {
        const snap = await this.firestore.collection('telegram_join_requests').count().get();
        return snap.data().count;
      } catch {
        // fallback to disk
      }
    }
    return Object.keys(this.state.pendingJoinRequests || {}).length;
  }

  public async getSubscriptionStats(): Promise<{
    totalUsers: number;
    verifiedSubscribers: number;
    unverifiedUsers: number;
    uzUsers: number;
    ruUsers: number;
    premiumUsers: number;
    activeToday: number;
  }> {
    const users = await this.listUsers(2000);
    const today = new Date().toISOString().slice(0, 10);
    let verifiedSubscribers = 0;
    let uzUsers = 0;
    let ruUsers = 0;
    let premiumUsers = 0;
    let activeToday = 0;
    for (const u of users) {
      if (u.isVerifiedMember) verifiedSubscribers += 1;
      if (u.language === 'ru') ruUsers += 1;
      else uzUsers += 1;
      if (u.isPremium && (!u.premiumUntil || new Date(u.premiumUntil).getTime() > Date.now())) {
        premiumUsers += 1;
      }
      if (u.lastSeenAt && u.lastSeenAt.startsWith(today)) {
        activeToday += 1;
      }
    }
    return {
      totalUsers: users.length,
      verifiedSubscribers,
      unverifiedUsers: Math.max(0, users.length - verifiedSubscribers),
      uzUsers,
      ruUsers,
      premiumUsers,
      activeToday,
    };
  }

  public async getEnhancedUserStats(): Promise<{
    totalUsers: number;
    newUsersToday: number;
    newUsersThisMonth: number;
    activeToday: number;
    verifiedSubscribers: number;
    totalSearches: number;
    totalFavorites: number;
    totalHistoryItems: number;
  }> {
    const users = await this.listUsers(5000);
    const now = new Date();
    const todayPrefix = now.toISOString().slice(0, 10);
    const monthPrefix = now.toISOString().slice(0, 7);
    let newUsersToday = 0;
    let newUsersThisMonth = 0;
    let activeToday = 0;
    let verifiedSubscribers = 0;
    let totalSearches = 0;
    let totalFavorites = 0;
    let totalHistoryItems = 0;

    for (const u of users) {
      if (u.joinedAt?.startsWith(todayPrefix)) newUsersToday += 1;
      if (u.joinedAt?.startsWith(monthPrefix)) newUsersThisMonth += 1;
      if (u.lastSeenAt?.startsWith(todayPrefix)) activeToday += 1;
      if (u.isVerifiedMember) verifiedSubscribers += 1;
      totalSearches += u.searchCount || 0;
      totalFavorites += (u.favoriteMovieIds || []).length;
      totalHistoryItems += (u.viewingHistory || []).length;
    }

    return {
      totalUsers: users.length,
      newUsersToday,
      newUsersThisMonth,
      activeToday,
      verifiedSubscribers,
      totalSearches,
      totalFavorites,
      totalHistoryItems,
    };
  }

  public async searchUsers(query: string): Promise<BotUserRecord[]> {
    const q = query.trim().toLowerCase().replace(/^@/, '');
    if (!q) return [];
    const users = await this.listUsers(2000);
    return users
      .filter(
        (u) =>
          u.telegramId.includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.firstName || '').toLowerCase().includes(q) ||
          (u.lastName || '').toLowerCase().includes(q)
      )
      .slice(0, 20);
  }

  // ================== PERSISTENT BOT ADMINS ==================
  public async isStoredBotAdmin(telegramUserId: number): Promise<boolean> {
    const key = String(telegramUserId);
    if (this.state.botAdmins && this.state.botAdmins[key]) {
      return true;
    }
    if (this.firestore) {
      try {
        const snap = await this.firestore.collection('telegram_bot_admins').doc(key).get();
        if (snap.exists) {
          if (!this.state.botAdmins) this.state.botAdmins = {};
          this.state.botAdmins[key] = snap.data() as BotAdminRecord;
          return true;
        }
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore isStoredBotAdmin error:', (err as Error).message);
      }
    }
    return false;
  }

  public async listBotAdmins(): Promise<BotAdminRecord[]> {
    if (this.firestore) {
      try {
        const snap = await this.firestore.collection('telegram_bot_admins').get();
        const records = snap.docs.map((d) => d.data() as BotAdminRecord);
        const map: Record<string, BotAdminRecord> = {};
        for (const r of records) map[r.telegramId] = r;
        this.state.botAdmins = map;
        return records.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore listBotAdmins error:', (err as Error).message);
      }
    }
    return Object.values(this.state.botAdmins || {}).sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  }

  public async addBotAdmin(telegramUserId: number, addedBy: number): Promise<BotAdminRecord> {
    const key = String(telegramUserId);
    const record: BotAdminRecord = {
      telegramId: key,
      addedBy,
      addedAt: new Date().toISOString(),
    };
    if (!this.state.botAdmins) this.state.botAdmins = {};
    this.state.botAdmins[key] = record;
    await this.persistDisk();
    if (this.firestore) {
      try {
        await this.firestore.collection('telegram_bot_admins').doc(key).set(record);
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore addBotAdmin error:', (err as Error).message);
      }
    }
    return record;
  }

  public async removeBotAdmin(telegramUserId: number): Promise<boolean> {
    const key = String(telegramUserId);
    let existed = false;
    if (this.state.botAdmins && this.state.botAdmins[key]) {
      delete this.state.botAdmins[key];
      existed = true;
      await this.persistDisk();
    }
    if (this.firestore) {
      try {
        const ref = this.firestore.collection('telegram_bot_admins').doc(key);
        const snap = await ref.get();
        if (snap.exists) {
          await ref.delete();
          existed = true;
        }
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore removeBotAdmin error:', (err as Error).message);
      }
    }
    return existed;
  }

  // ================== PERSISTENT ADMIN WIZARD SESSIONS ==================
  public async getAdminSession(telegramUserId: number): Promise<AdminSessionRecord | null> {
    const key = String(telegramUserId);
    if (this.state.adminSessions && this.state.adminSessions[key]) {
      return this.state.adminSessions[key];
    }
    if (this.firestore) {
      try {
        const snap = await this.firestore.collection('telegram_admin_sessions').doc(key).get();
        if (snap.exists) {
          const data = snap.data() as AdminSessionRecord;
          if (!this.state.adminSessions) this.state.adminSessions = {};
          this.state.adminSessions[key] = data;
          return data;
        }
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore getAdminSession error:', (err as Error).message);
      }
    }
    return null;
  }

  public async setAdminSession(telegramUserId: number, session: AdminSessionRecord): Promise<void> {
    const key = String(telegramUserId);
    const stamped: AdminSessionRecord = {
      ...session,
      updatedAt: new Date().toISOString(),
    };
    if (!this.state.adminSessions) this.state.adminSessions = {};
    this.state.adminSessions[key] = stamped;
    await this.persistDisk();
    if (this.firestore) {
      try {
        await this.firestore.collection('telegram_admin_sessions').doc(key).set(stamped);
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore setAdminSession error:', (err as Error).message);
      }
    }
  }

  public async clearAdminSession(telegramUserId: number): Promise<void> {
    const key = String(telegramUserId);
    if (this.state.adminSessions && this.state.adminSessions[key]) {
      delete this.state.adminSessions[key];
      await this.persistDisk();
    }
    if (this.firestore) {
      try {
        await this.firestore.collection('telegram_admin_sessions').doc(key).delete();
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore clearAdminSession error:', (err as Error).message);
      }
    }
  }

  // ================== PERSISTENT USER SESSIONS (e.g. search prompt) ==================
  public async getUserSession(telegramUserId: number): Promise<UserSessionRecord | null> {
    const key = String(telegramUserId);
    if (this.state.userSessions && this.state.userSessions[key]) {
      return this.state.userSessions[key];
    }
    if (this.firestore) {
      try {
        const snap = await this.firestore.collection('telegram_user_sessions').doc(key).get();
        if (snap.exists) {
          const data = snap.data() as UserSessionRecord;
          if (!this.state.userSessions) this.state.userSessions = {};
          this.state.userSessions[key] = data;
          return data;
        }
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore getUserSession error:', (err as Error).message);
      }
    }
    return null;
  }

  public async setUserSession(telegramUserId: number, flow: UserSessionRecord['flow']): Promise<void> {
    const key = String(telegramUserId);
    const stamped: UserSessionRecord = { flow, updatedAt: new Date().toISOString() };
    if (!this.state.userSessions) this.state.userSessions = {};
    this.state.userSessions[key] = stamped;
    await this.persistDisk();
    if (this.firestore) {
      try {
        await this.firestore.collection('telegram_user_sessions').doc(key).set(stamped);
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore setUserSession error:', (err as Error).message);
      }
    }
  }

  public async clearUserSession(telegramUserId: number): Promise<void> {
    const key = String(telegramUserId);
    if (this.state.userSessions && this.state.userSessions[key]) {
      delete this.state.userSessions[key];
      await this.persistDisk();
    }
    if (this.firestore) {
      try {
        await this.firestore.collection('telegram_user_sessions').doc(key).delete();
      } catch (err) {
        console.error('[PLAYX-BOT] Firestore clearUserSession error:', (err as Error).message);
      }
    }
  }
}
