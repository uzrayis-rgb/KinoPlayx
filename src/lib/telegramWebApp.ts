export interface TelegramWebAppHaptic {
  impactOccurred?: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  notificationOccurred?: (type: 'error' | 'success' | 'warning') => void;
  selectionChanged?: () => void;
}

export interface TelegramWebAppUserUnsafe {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
  is_premium?: boolean;
}

export interface TelegramWebAppInstance {
  initData?: string;
  initDataUnsafe?: {
    user?: TelegramWebAppUserUnsafe;
    start_param?: string;
  };
  platform?: string;
  version?: string;
  colorScheme?: 'light' | 'dark';
  viewportHeight?: number;
  viewportStableHeight?: number;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  openLink?: (url: string, options?: { try_instant_view?: boolean }) => void;
  enableClosingConfirmation?: () => void;
  HapticFeedback?: TelegramWebAppHaptic;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
  }
}

export interface MiniAppSessionUser {
  telegramId: string;
  firstName: string;
  lastName: string;
  username: string;
  language: 'uz' | 'ru';
  hasSelectedLanguage: boolean;
  favoriteMovieIds: string[];
  ratings: Record<string, { stars: number; updatedAt: string }>;
  searchHistory: Array<{ query: string; searchType: 'title' | 'code'; createdAt: string }>;
  viewingHistory?: Array<{ movieId: string; watchedAt: string }>;
  referralCount: number;
  isVerifiedMember: boolean;
  isPremium: boolean;
  premiumUntil: string;
  joinedAt: string;
}

export interface MissingMandatoryChannel {
  id: string;
  title: string;
  channelId: string;
  inviteUrl: string;
  channelType?: 'public' | 'private' | 'join_request';
  status?: 'not_subscribed' | 'pending_approval' | 'config_error';
}

export function getTelegramWebApp(): TelegramWebAppInstance | null {
  if (typeof window === 'undefined') return null;
  return window.Telegram?.WebApp || null;
}

export function getTelegramInitData(): string {
  const wa = getTelegramWebApp();
  return (wa?.initData || '').trim();
}

export function isInTelegramMiniApp(): boolean {
  return getTelegramInitData().length > 0;
}

export function initTelegramMiniApp(): void {
  const wa = getTelegramWebApp();
  if (!wa) return;
  try {
    wa.ready?.();
    wa.expand?.();
    wa.setHeaderColor?.('#08080A');
    wa.setBackgroundColor?.('#08080A');
  } catch {
    // ignore unsupported methods on older Telegram clients
  }
}

export function hapticImpact(style: 'light' | 'medium' = 'light'): void {
  try {
    getTelegramWebApp()?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    // ignore
  }
}

export function hapticNotify(type: 'success' | 'warning' | 'error'): void {
  try {
    getTelegramWebApp()?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    // ignore
  }
}

export function isSafeTelegramUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl.trim());
    return (
      u.protocol === 'https:' &&
      (u.hostname === 't.me' || u.hostname === 'telegram.me') &&
      u.pathname.length > 1
    );
  } catch {
    return false;
  }
}

export function openTelegramLinkSafe(url: string): boolean {
  if (!isSafeTelegramUrl(url)) return false;
  const wa = getTelegramWebApp();
  if (wa?.openTelegramLink && isInTelegramMiniApp()) {
    try {
      wa.openTelegramLink(url);
      return true;
    } catch {
      // fall through to anchor click
    }
  }
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.click();
  return true;
}

export function openExternalLinkSafe(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
  } catch {
    return false;
  }
  if (isSafeTelegramUrl(url)) {
    return openTelegramLinkSafe(url);
  }
  const wa = getTelegramWebApp();
  if (wa?.openLink && isInTelegramMiniApp()) {
    try {
      wa.openLink(url);
      return true;
    } catch {
      // fall through
    }
  }
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.click();
  return true;
}
