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

export interface BotUserRecord {
  telegramId: string;
  chatId: number;
  firstName: string;
  lastName: string;
  username: string;
  language: BotLang;
  hasSelectedLanguage: boolean;
  favoriteMovieIds: string[];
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

interface PersistedState {
  users: Record<string, BotUserRecord>;
  processedUpdateIds: number[];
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
        };
        for (const id of this.state.processedUpdateIds) {
          if (typeof id === 'number') this.processedSet.add(id);
        }
      }
    } catch (err) {
      console.error('[PLAYX-BOT] Failed to read disk state; starting with clean memory state:', (err as Error).message);
      this.state = { users: {}, processedUpdateIds: [] };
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
}
