export type AppLanguage = 'uz' | 'ru';

export type NavSection =
  | 'home'
  | 'movies'
  | 'categories'
  | 'favorites'
  | 'top'
  | 'ratings'
  | 'premium'
  | 'profile'
  | 'admin'
  | 'setup';

export interface UserProfile {
  uid: string;
  email?: string;
  displayName: string;
  username?: string;
  telegramId?: string;
  photoUrl?: string;
  language: AppLanguage;
  role: 'user' | 'admin';
  isPremium: boolean;
  premiumUntil?: string;
  referralCode: string;
  referredBy?: string;
  referralCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  isPremiumOnly: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Movie {
  id: string;
  code: string;
  titleUz: string;
  titleRu: string;
  titleLowerUz: string;
  titleLowerRu: string;
  descriptionUz: string;
  descriptionRu: string;
  releaseYear: number;
  categoryIds: string[];
  durationMinutes: number;
  language: string;
  quality?: string;
  editorialRating?: number;
  hasValidLink?: boolean;
  isPrivateChannel?: boolean;
  posterUrl: string;
  telegramChannelId: string;
  telegramMessageId: number;
  telegramPostUrl: string;
  isFeatured: boolean;
  isPremiumOnly: boolean;
  viewsCount: number;
  telegramOpensCount: number;
  searchHitsCount: number;
  ratingSum: number;
  ratingCount: number;
  averageRating: number;
  createdAt: string;
  updatedAt: string;
}

export interface Favorite {
  id: string;
  userId: string;
  movieId: string;
  createdAt: string;
}

export interface Rating {
  id: string;
  userId: string;
  movieId: string;
  stars: number;
  createdAt: string;
  updatedAt: string;
}

export type MandatoryChannelType = 'public' | 'private' | 'join_request';

export interface MandatoryChannel {
  id: string;
  title: string;
  channelId: string;
  username?: string;
  inviteUrl: string;
  channelType?: MandatoryChannelType;
  isEnabled: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Referral {
  id: string;
  referrerUid: string;
  referredUid: string;
  referralCode: string;
  rewardGranted: boolean;
  createdAt: string;
}

export interface PremiumPlan {
  id: string;
  nameUz: string;
  nameRu: string;
  descriptionUz?: string;
  descriptionRu?: string;
  priceUzs: number;
  durationDays: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PremiumSubscription {
  id: string;
  userId: string;
  planId: string;
  status: 'active' | 'expired' | 'canceled';
  startsAt: string;
  endsAt: string;
  grantedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  planId: string;
  amountUzs: number;
  method: string;
  referenceNote?: string;
  status: 'pending' | 'verified' | 'rejected';
  verifiedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Advertisement {
  id: string;
  titleUz: string;
  titleRu: string;
  bodyUz?: string;
  bodyRu?: string;
  imageUrl?: string;
  buttonLabelUz?: string;
  buttonLabelRu?: string;
  targetUrl?: string;
  startsAt?: string;
  endsAt?: string;
  isEnabled: boolean;
  impressionsCount: number;
  clicksCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SearchHistoryEntry {
  id: string;
  userId: string;
  query: string;
  searchType: 'title' | 'code';
  matchedMovieId?: string;
  createdAt: string;
}

export interface MovieStatisticEvent {
  id: string;
  eventType: 'view' | 'telegram_open' | 'search';
  movieId: string;
  createdAt: string;
}

export interface BroadcastRecord {
  id: string;
  title: string;
  messageText: string;
  targetAudience: 'all' | 'premium' | 'uz' | 'ru';
  sentCount: number;
  failedCount: number;
  createdBy: string;
  createdAt: string;
}

export interface SystemSettings {
  siteName: string;
  defaultLanguage: AppLanguage;
  hideAdsForPremium: boolean;
  referralRewardDays: number;
  freeFavoritesLimit: number;
  premiumFavoritesLimit: number;
  botUsername?: string;
  primaryMovieChannelUrl?: string;
  updatedAt: string;
}

export interface TelegramLinkParsed {
  channelId: string;
  messageId: number;
  normalizedUrl: string;
  isPrivate: boolean;
}

export const DEFAULT_CATEGORIES: Omit<Category, 'createdAt' | 'updatedAt'>[] = [
  { id: 'action', slug: 'action', nameUz: 'Jangari', nameRu: 'Боевик', isPremiumOnly: false, sortOrder: 1 },
  { id: 'comedy', slug: 'comedy', nameUz: 'Komediya', nameRu: 'Комедия', isPremiumOnly: false, sortOrder: 2 },
  { id: 'horror', slug: 'horror', nameUz: "Qo'rqinchli", nameRu: 'Ужасы', isPremiumOnly: false, sortOrder: 3 },
  { id: 'drama', slug: 'drama', nameUz: 'Drama', nameRu: 'Драма', isPremiumOnly: false, sortOrder: 4 },
  { id: 'sci-fi', slug: 'sci-fi', nameUz: 'Fantastika', nameRu: 'Фантастика', isPremiumOnly: false, sortOrder: 5 },
  { id: 'adventure', slug: 'adventure', nameUz: 'Sarguzasht', nameRu: 'Приключения', isPremiumOnly: false, sortOrder: 6 },
  { id: 'romance', slug: 'romance', nameUz: 'Romantika', nameRu: 'Романтика', isPremiumOnly: false, sortOrder: 7 },
  { id: 'animation', slug: 'animation', nameUz: 'Animatsiya', nameRu: 'Анимация', isPremiumOnly: false, sortOrder: 8 },
  { id: 'historical', slug: 'historical', nameUz: 'Tarixiy', nameRu: 'Исторический', isPremiumOnly: false, sortOrder: 9 },
  { id: 'uzbek-movies', slug: 'uzbek-movies', nameUz: "O'zbek kinolari", nameRu: 'Узбекские фильмы', isPremiumOnly: false, sortOrder: 10 },
  { id: 'turkish-movies', slug: 'turkish-movies', nameUz: 'Turk kinolari', nameRu: 'Турецкие фильмы', isPremiumOnly: false, sortOrder: 11 },
  { id: 'korean-movies', slug: 'korean-movies', nameUz: 'Koreya kinolari', nameRu: 'Корейские фильмы', isPremiumOnly: false, sortOrder: 12 },
  { id: 'indian-movies', slug: 'indian-movies', nameUz: 'Hind kinolari', nameRu: 'Индийские фильмы', isPremiumOnly: false, sortOrder: 13 },
  { id: 'series', slug: 'series', nameUz: 'Seriallar', nameRu: 'Сериалы', isPremiumOnly: false, sortOrder: 14 },
];

export const DEFAULT_SETTINGS: Omit<SystemSettings, 'updatedAt'> = {
  siteName: 'FILMPLAYX',
  defaultLanguage: 'uz',
  hideAdsForPremium: true,
  referralRewardDays: 3,
  freeFavoritesLimit: 50,
  premiumFavoritesLimit: 500,
  botUsername: '',
  primaryMovieChannelUrl: '',
};

export const CINEMA_ARTWORKS = {
  hero: '/src/assets/images/hero_cinema_backdrop_1797767397497.jpg',
  action: '/src/assets/images/poster_midnight_action_1797767396466.jpg',
  historical: '/src/assets/images/poster_samarkand_epic_1797767397541.jpg',
  scifi: '/src/assets/images/poster_cosmos_scifi_1797767397324.jpg',
  drama: '/src/assets/images/poster_velvet_drama_1797767397580.jpg',
  horror: '/src/assets/images/poster_shadow_horror_1797767398128.jpg',
} as const;

export function parseTelegramPostUrl(rawUrl: string): TelegramLinkParsed | null {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || (parsed.hostname !== 't.me' && parsed.hostname !== 'telegram.me')) {
    return null;
  }
  const segments = parsed.pathname.split('/').filter(Boolean);
  // Private channel format: https://t.me/c/<channelId>/<messageId>
  if (segments.length === 3 && segments[0] === 'c') {
    const numericChannel = segments[1];
    const messageId = Number(segments[2]);
    if (/^\d{5,20}$/.test(numericChannel) && Number.isInteger(messageId) && messageId > 0) {
      return {
        channelId: `-100${numericChannel}`,
        messageId,
        normalizedUrl: `https://t.me/c/${numericChannel}/${messageId}`,
        isPrivate: true,
      };
    }
    return null;
  }
  // Public channel format: https://t.me/<username>/<messageId>
  if (segments.length === 2) {
    const username = segments[0];
    const messageId = Number(segments[1]);
    if (/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(username) && Number.isInteger(messageId) && messageId > 0) {
      return {
        channelId: `@${username}`,
        messageId,
        normalizedUrl: `https://t.me/${username}/${messageId}`,
        isPrivate: false,
      };
    }
  }
  return null;
}

export function isValidTelegramChannelInvite(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  try {
    const u = new URL(trimmed);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 't.me' || u.hostname === 'telegram.me') &&
      u.pathname.length > 2 &&
      /^\/[a-zA-Z0-9_+\-]+$/.test(u.pathname)
    );
  } catch {
    return false;
  }
}

export function generateMovieCode(existingCodes: Set<string>): string {
  for (let i = 0; i < 40; i++) {
    const num = Math.floor(1000 + Math.random() * 8999);
    const code = `PX-${num}`;
    if (!existingCodes.has(code)) return code;
  }
  return `PX-${Date.now().toString().slice(-6)}`;
}

export function formatDuration(minutes: number, lang: AppLanguage): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return lang === 'uz' ? `${m} daq` : `${m} мин`;
  if (m === 0) return lang === 'uz' ? `${h} soat` : `${h} ч`;
  return lang === 'uz' ? `${h} s ${m} daq` : `${h} ч ${m} мин`;
}
