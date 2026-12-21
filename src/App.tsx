import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Grid,
  Heart,
  Home,
  Menu,
  Plus,
  Search,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { auth, googleProvider, testFirestoreConnection } from './lib/firebase';
import {
  addFavorite,
  addSearchHistoryEntry,
  checkIsAdminUser,
  clearUserSearchHistory,
  ensureUserProfile,
  fetchAds,
  fetchCategories,
  fetchMandatoryChannels,
  fetchMovieEvents,
  fetchMovies,
  fetchPremiumPlans,
  fetchRatings,
  fetchSystemSettings,
  fetchUserFavorites,
  fetchUserPayments,
  fetchUserSearchHistory,
  recordMovieEvent,
  removeFavorite,
  submitMovieRating,
  submitPaymentRequest,
  trackAdMetric,
  updateUserProfile,
} from './lib/dataService';
import {
  CINEMA_ARTWORKS,
  DEFAULT_SETTINGS,
  type Advertisement,
  type AppLanguage,
  type Category,
  type Favorite,
  type MandatoryChannel,
  type Movie,
  type MovieStatisticEvent,
  type NavSection,
  type PaymentRecord,
  type PremiumPlan,
  type Rating,
  type SearchHistoryEntry,
  type SystemSettings,
  type UserProfile,
} from './lib/types';
import { TRANSLATIONS } from './lib/i18n';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MovieCard } from './components/MovieCard';
import { MovieDetailModal } from './components/MovieDetailModal';
import { TelegramSetupView } from './components/TelegramSetupView';
import { AdminDashboard } from './components/AdminDashboard';
import {
  FavoritesView,
  PremiumView,
  ProfileView,
  RatingsView,
  TopMoviesView,
} from './components/UserViews';
import { SubscriptionGate } from './components/SubscriptionGate';
import { TelegramLaunchScreen } from './components/TelegramLaunchScreen';
import { FilmplayxLogo } from './components/FilmplayxLogo';
import { MiniAppCatalog } from './components/MiniAppCatalog';
import { parseTelegramPostUrl } from './lib/types';
import {
  getTelegramInitData,
  hapticImpact,
  hapticNotify,
  initTelegramMiniApp,
  isInTelegramMiniApp,
  openTelegramLinkSafe,
  type MiniAppSessionUser,
  type MissingMandatoryChannel,
} from './lib/telegramWebApp';

const PAGE_SIZE = 15;

function readInitialLang(): AppLanguage {
  try {
    const saved = localStorage.getItem('playx_lang');
    if (saved === 'ru' || saved === 'uz') return saved;
  } catch {
    // ignore storage errors
  }
  return 'uz';
}

function PlayxApp() {
  const [lang, setLang] = useState<AppLanguage>(readInitialLang);
  const t = TRANSLATIONS[lang];

  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [channels, setChannels] = useState<MandatoryChannel[]>([]);
  const [plans, setPlans] = useState<PremiumPlan[]>([]);
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [events, setEvents] = useState<MovieStatisticEvent[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  });

  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>([]);
  const [userPayments, setUserPayments] = useState<PaymentRecord[]>([]);

  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [adminInitialTab, setAdminInitialTab] = useState<'overview' | 'addMovie'>('overview');

  // Search & filtering state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'title' | 'code'>('title');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'popular' | 'rating'>('newest');
  const [page, setPage] = useState(1);

  // Toast notifications
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);
  const impressionTracked = useRef<Set<string>>(new Set());

  // Telegram Mini App state (populated only when launched inside Telegram)
  const [inMiniApp, setInMiniApp] = useState(false);
  const [miniAppChecking, setMiniAppChecking] = useState(false);
  const [miniAppUser, setMiniAppUser] = useState<MiniAppSessionUser | null>(null);
  const [miniAppAllowed, setMiniAppAllowed] = useState(true);
  const [miniAppMissingChannels, setMiniAppMissingChannels] = useState<MissingMandatoryChannel[]>([]);
  const [miniAppHasPendingRequest, setMiniAppHasPendingRequest] = useState(false);
  const [miniAppConfigErrors, setMiniAppConfigErrors] = useState(false);
  const [miniAppError, setMiniAppError] = useState<string | null>(null);
  const [miniAppSessionError, setMiniAppSessionError] = useState<string | null>(null);
  const [verifyingSub, setVerifyingSub] = useState(false);
  const [checkingWatchMovieId, setCheckingWatchMovieId] = useState<string | null>(null);
  const [pendingWatchMovie, setPendingWatchMovie] = useState<Movie | null>(null);
  const [botUsername, setBotUsername] = useState('');
  const [adminMode, setAdminMode] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('admin') === '1' || p.get('panel') === 'admin';
    } catch {
      return false;
    }
  });

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3400);
  }, []);

  const handleChangeLang = useCallback(
    (next: AppLanguage) => {
      setLang(next);
      try {
        localStorage.setItem('playx_lang', next);
      } catch {
        // ignore
      }
      if (userProfile) {
        void updateUserProfile(userProfile.uid, { language: next });
        setUserProfile((p) => (p ? { ...p, language: next } : p));
      }
      if (inMiniApp) {
        const initData = getTelegramInitData();
        if (initData) {
          void fetch('/api/miniapp/profile', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData, language: next }),
          }).catch(() => {});
        }
        setMiniAppUser((u) => (u ? { ...u, language: next } : u));
      }
    },
    [inMiniApp, userProfile]
  );

  // Initialize Telegram Mini App SDK & authenticate initData; catalog loads immediately, subscription gate fires on Watch
  useEffect(() => {
    if (!isInTelegramMiniApp()) return;
    initTelegramMiniApp();
    setInMiniApp(true);
    setMiniAppChecking(true);
    setMiniAppAllowed(true);
    setMiniAppSessionError(null);

    const initData = getTelegramInitData();
    void fetch('/api/miniapp/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData }),
    })
      .then(async (resp) => {
        const data = (await resp.json()) as {
          ok?: boolean;
          error?: string;
          user?: MiniAppSessionUser;
          subscription?: {
            subscribedAll: boolean;
            hasPendingRequest?: boolean;
            missing: MissingMandatoryChannel[];
            hasConfigErrors?: boolean;
          };
        };
        if (!resp.ok || !data.ok || !data.user) {
          setMiniAppSessionError(data.error || 'Could not verify Telegram Mini App session.');
          return;
        }
        setMiniAppUser(data.user);
        setLang('uz');
        setMiniAppMissingChannels(data.subscription?.missing || []);
        setMiniAppHasPendingRequest(Boolean(data.subscription?.hasPendingRequest));
        setMiniAppConfigErrors(Boolean(data.subscription?.hasConfigErrors));
      })
      .catch(() => {
        setMiniAppSessionError('Tarmoq xatoligi. Iltimos, Mini App’ni qayta oching.');
      })
      .finally(() => {
        setMiniAppChecking(false);
      });
  }, []);

  const handleMiniAppWatch = useCallback(
    async (movie: Movie) => {
      const initData = getTelegramInitData();
      if (!initData) {
        notify(t.common.error, true);
        return;
      }
      setCheckingWatchMovieId(movie.id);
      setMiniAppError(null);
      try {
        const resp = await fetch('/api/miniapp/watch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData, movieId: movie.id }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          mode?: 'bot_video' | 'channel_post';
          url?: string;
          error?: string;
          isPrivateChannel?: boolean;
          accessNote?: string;
          hasPendingRequest?: boolean;
          missing?: MissingMandatoryChannel[];
          hasConfigErrors?: boolean;
        };
        if (resp.status === 403) {
          hapticNotify('warning');
          setPendingWatchMovie(movie);
          setMiniAppMissingChannels(data.missing || []);
          setMiniAppHasPendingRequest(Boolean(data.hasPendingRequest));
          setMiniAppConfigErrors(Boolean(data.hasConfigErrors));
          setMiniAppError(data.error || null);
          setMiniAppAllowed(false);
          return;
        }
        if (!resp.ok || !data.ok || !data.url) {
          hapticNotify('error');
          notify(
            data.error || 'Ushbu film uchun to‘g‘ri Telegram havolasi kiritilmagan.',
            true
          );
          return;
        }
        hapticNotify('success');
        setPendingWatchMovie(null);
        setMiniAppAllowed(true);
        setMiniAppMissingChannels([]);
        setMiniAppHasPendingRequest(false);
        setMiniAppUser((u) => {
          if (!u) return u;
          const prev = (u.viewingHistory || []).filter((h) => h.movieId !== movie.id);
          return {
            ...u,
            viewingHistory: [
              { movieId: movie.id, watchedAt: new Date().toISOString() },
              ...prev,
            ].slice(0, 50),
          };
        });
        setMovies((prev) =>
          prev.map((m) =>
            m.id === movie.id
              ? {
                  ...m,
                  viewsCount: m.viewsCount + 1,
                  telegramOpensCount: m.telegramOpensCount + 1,
                }
              : m
          )
        );
        if (data.mode === 'bot_video') {
          notify('🎬 Film Telegram bot chatiga yuborildi!');
        } else if (data.accessNote) {
          notify(data.accessNote);
        }
        openTelegramLinkSafe(data.url);
      } catch {
        hapticNotify('error');
        notify(
          lang === 'uz'
            ? 'Tarmoq xatoligi. Qayta urinib koʻring.'
            : 'Ошибка сети. Попробуйте ещё раз.',
          true
        );
      } finally {
        setCheckingWatchMovieId(null);
      }
    },
    [lang, notify, t.common.error]
  );

  const handleVerifyMiniAppSub = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    setVerifyingSub(true);
    setMiniAppError(null);
    try {
      // If user clicked Watch on a specific movie, re-check directly against /api/miniapp/watch so approved users open the movie immediately!
      if (pendingWatchMovie) {
        const resp = await fetch('/api/miniapp/watch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ initData, movieId: pendingWatchMovie.id }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          mode?: 'bot_video' | 'channel_post';
          url?: string;
          error?: string;
          hasPendingRequest?: boolean;
          missing?: MissingMandatoryChannel[];
          hasConfigErrors?: boolean;
        };
        if (resp.status === 403) {
          const isPending = Boolean(data.hasPendingRequest);
          hapticNotify('warning');
          setMiniAppMissingChannels(data.missing || []);
          setMiniAppHasPendingRequest(isPending);
          setMiniAppConfigErrors(Boolean(data.hasConfigErrors));
          setMiniAppError(
            isPending
              ? '⏳ Arizangiz ko‘rib chiqilmoqda. Kanal administratori tasdiqlashini kuting.'
              : data.error ||
                  (lang === 'uz'
                    ? 'Hali barcha majburiy kanallarga obuna bo‘lmagansiz.'
                    : 'Вы ещё не подписаны на все обязательные каналы.')
          );
          return;
        }
        if (resp.ok && data.ok && data.url) {
          hapticNotify('success');
          setMiniAppAllowed(true);
          setMiniAppMissingChannels([]);
          setMiniAppHasPendingRequest(false);
          setPendingWatchMovie(null);
          notify(
            data.mode === 'bot_video'
              ? lang === 'uz'
                ? '🎬 Film Telegram bot chatiga yuborildi!'
                : '🎬 Фильм отправлен в чат бота!'
              : lang === 'uz'
              ? 'Obuna tasdiqlandi! Film ochilmoqda...'
              : 'Подписка подтверждена!'
          );
          openTelegramLinkSafe(data.url);
          return;
        }
        hapticNotify('error');
        setMiniAppError(data.error || t.common.error);
        return;
      }

      const resp = await fetch('/api/miniapp/verify-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        subscribedAll?: boolean;
        hasPendingRequest?: boolean;
        missing?: MissingMandatoryChannel[];
        hasConfigErrors?: boolean;
      };
      if (!resp.ok || !data.ok) {
        hapticNotify('error');
        setMiniAppError(data.error || 'Verification failed. Please try again.');
        return;
      }
      setMiniAppMissingChannels(data.missing || []);
      setMiniAppHasPendingRequest(Boolean(data.hasPendingRequest));
      setMiniAppConfigErrors(Boolean(data.hasConfigErrors));
      if (data.subscribedAll) {
        hapticNotify('success');
        setMiniAppAllowed(true);
        notify(lang === 'uz' ? 'Obuna tasdiqlandi!' : 'Подписка подтверждена!');
      } else {
        hapticNotify('warning');
        setMiniAppError(
          data.hasPendingRequest
            ? '⏳ Arizangiz ko‘rib chiqilmoqda. Kanal administratori tasdiqlashini kuting.'
            : lang === 'uz'
            ? 'Hali barcha majburiy kanallarga obuna bo‘lmagansiz.'
            : 'Вы ещё не подписаны на все обязательные каналы.'
        );
      }
    } catch {
      hapticNotify('error');
      setMiniAppError(
        lang === 'uz'
          ? 'Tarmoq xatoligi. Qayta urinib koʻring.'
          : 'Ошибка сети. Попробуйте ещё раз.'
      );
    } finally {
      setVerifyingSub(false);
    }
  }, [lang, notify, pendingWatchMovie, t.common.error]);

  // Capture referral parameter in URL safely
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref && /^[A-Z0-9-]{4,32}$/i.test(ref)) {
      try {
        localStorage.setItem('playx_pending_ref', ref.toUpperCase());
      } catch {
        // ignore
      }
    }
  }, []);

  const loadProtectedMiniAppCatalog = useCallback(async () => {
    const initData = getTelegramInitData();
    if (!initData) return;
    setLoadingCatalog(true);
    try {
      const resp = await fetch('/api/miniapp/movies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        movies?: Movie[];
        categories?: Category[];
        advertisements?: Advertisement[];
        missing?: MissingMandatoryChannel[];
        hasConfigErrors?: boolean;
        error?: string;
      };
      if (resp.status === 403) {
        setMiniAppAllowed(false);
        setMiniAppMissingChannels(data.missing || []);
        setMiniAppConfigErrors(Boolean(data.hasConfigErrors));
        setMovies([]);
        return;
      }
      if (!resp.ok || !data.ok) {
        notify(data.error || t.common.error, true);
        return;
      }
      setMovies(data.movies || []);
      setCategories(data.categories || []);
      setAds(data.advertisements || []);
    } catch {
      notify(
        lang === 'uz'
          ? 'Katalogni yuklashda tarmoq xatoligi yuz berdi.'
          : 'Ошибка сети при загрузке каталога.',
        true
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, [lang, notify, t.common.error]);

  const loadPublicCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [mv, cat, ch, pl, adList, rt, ev, cfg] = await Promise.all([
        fetchMovies(200),
        fetchCategories(),
        fetchMandatoryChannels(),
        fetchPremiumPlans(),
        fetchAds(),
        fetchRatings(500),
        fetchMovieEvents(400),
        fetchSystemSettings(),
      ]);
      setMovies(mv);
      setCategories(cat);
      setChannels(ch);
      setPlans(pl);
      setAds(adList);
      setRatings(rt);
      setEvents(ev);
      setSettings(cfg);
    } catch (err) {
      console.error('Catalog load error:', err);
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  // Load public bot username from health endpoint for the Telegram launch screen
  useEffect(() => {
    void fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { botUsername?: string } | null) => {
        if (d?.botUsername) setBotUsername(d.botUsername);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
    if (isInTelegramMiniApp()) {
      return;
    }
    if (adminMode || isAdmin) {
      void loadPublicCatalog();
    } else {
      setLoadingCatalog(false);
    }
  }, [adminMode, isAdmin, loadPublicCatalog]);

  useEffect(() => {
    if (inMiniApp && !miniAppChecking && !miniAppSessionError && miniAppUser) {
      void loadProtectedMiniAppCatalog();
    }
  }, [inMiniApp, miniAppChecking, miniAppSessionError, miniAppUser, loadProtectedMiniAppCatalog]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUserProfile(null);
        setIsAdmin(false);
        setFavorites([]);
        setSearchHistory([]);
        setUserPayments([]);
        setAuthReady(true);
        return;
      }
      try {
        let pendingRef: string | null = null;
        try {
          pendingRef = localStorage.getItem('playx_pending_ref');
        } catch {
          // ignore
        }
        const profile = await ensureUserProfile(fbUser, readInitialLang(), pendingRef);
        const adminFlag = await checkIsAdminUser(
          fbUser.uid,
          fbUser.email,
          fbUser.emailVerified
        );
        setUserProfile(profile);
        setIsAdmin(adminFlag);
        if (profile.language === 'uz' || profile.language === 'ru') {
          setLang(profile.language);
        }
        const [favs, hist, pays] = await Promise.all([
          fetchUserFavorites(fbUser.uid),
          fetchUserSearchHistory(fbUser.uid),
          fetchUserPayments(fbUser.uid),
        ]);
        setFavorites(favs);
        setSearchHistory(hist);
        setUserPayments(pays);
      } catch (err) {
        console.error('Auth hydration error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Open movie via ?movie=CODE deep link once movies load
  useEffect(() => {
    if (movies.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('movie');
    if (code) {
      const hit = movies.find((m) => m.code.toUpperCase() === code.toUpperCase());
      if (hit) setSelectedMovie(hit);
    }
  }, [movies]);

  const handleSignIn = useCallback(async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      notify((err as Error).message || t.common.error, true);
    } finally {
      setSigningIn(false);
    }
  }, [notify, signingIn, t.common.error]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveNav('home');
  }, []);

  const favoriteIds = useMemo(() => {
    const s = new Set(favorites.map((f) => f.movieId));
    if (miniAppUser) {
      for (const id of miniAppUser.favoriteMovieIds) s.add(id);
    }
    return s;
  }, [favorites, miniAppUser]);

  const userRatingMap = useMemo(() => {
    const map = new Map<string, Rating>();
    if (userProfile) {
      for (const r of ratings) {
        if (r.userId === userProfile.uid) map.set(r.movieId, r);
      }
    }
    if (miniAppUser?.ratings) {
      for (const [movieId, entry] of Object.entries(miniAppUser.ratings)) {
        if (!map.has(movieId)) {
          map.set(movieId, {
            id: `tg_${miniAppUser.telegramId}_${movieId}`,
            userId: miniAppUser.telegramId,
            movieId,
            stars: entry.stars,
            createdAt: entry.updatedAt,
            updatedAt: entry.updatedAt,
          });
        }
      }
    }
    return map;
  }, [ratings, userProfile, miniAppUser]);

  const userStarsByMovie = useMemo(() => {
    const map = new Map<string, number>();
    userRatingMap.forEach((r, movieId) => map.set(movieId, r.stars));
    return map;
  }, [userRatingMap]);

  const canAccessPremium = Boolean(userProfile?.isPremium || miniAppUser?.isPremium || isAdmin);

  // Active ad (hidden for premium users if enabled in settings)
  const activeAd = useMemo(() => {
    if (settings.hideAdsForPremium && (userProfile?.isPremium || miniAppUser?.isPremium)) return null;
    return ads.find((a) => a.isEnabled) || null;
  }, [ads, settings.hideAdsForPremium, userProfile?.isPremium, miniAppUser?.isPremium]);

  useEffect(() => {
    if (!activeAd || impressionTracked.current.has(activeAd.id)) return;
    impressionTracked.current.add(activeAd.id);
    void trackAdMetric(activeAd.id, 'impressionsCount');
  }, [activeAd]);

  const handleOpenMovie = useCallback(
    (movie: Movie) => {
      hapticImpact('light');
      setSelectedMovie(movie);
      void recordMovieEvent(movie.id, 'view');
      setMovies((prev) =>
        prev.map((m) => (m.id === movie.id ? { ...m, viewsCount: m.viewsCount + 1 } : m))
      );
    },
    []
  );

  const handleWatchTelegram = useCallback(
    async (movie: Movie) => {
      const invalidMsg =
        lang === 'uz'
          ? 'Bu film uchun toʻgʻri Telegram post havolasi kiritilmagan.'
          : 'Для этого фильма не указана корректная ссылка на пост в Telegram.';

      // Inside Mini App: strictly verify subscription & exact post URL on backend first
      if (inMiniApp) {
        const initData = getTelegramInitData();
        if (!initData) {
          notify(t.common.error, true);
          return;
        }
        try {
          const resp = await fetch('/api/miniapp/watch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData, movieId: movie.id }),
          });
          const data = (await resp.json()) as {
            ok?: boolean;
            url?: string;
            error?: string;
            missing?: MissingMandatoryChannel[];
            hasConfigErrors?: boolean;
          };
          if (resp.status === 403) {
            hapticNotify('warning');
            setMiniAppAllowed(false);
            setMiniAppMissingChannels(data.missing || []);
            setMiniAppConfigErrors(Boolean(data.hasConfigErrors));
            notify(
              lang === 'uz'
                ? 'Avval barcha majburiy kanallarga aʼzo boʻling.'
                : 'Сначала подпишитесь на все обязательные каналы.',
              true
            );
            return;
          }
          if (!resp.ok || !data.ok || !data.url) {
            hapticNotify('error');
            notify(data.error || invalidMsg, true);
            return;
          }
          if (!openTelegramLinkSafe(data.url)) {
            notify(invalidMsg, true);
            return;
          }
          hapticImpact('medium');
          void recordMovieEvent(movie.id, 'telegram_open');
          setMovies((prev) =>
            prev.map((m) =>
              m.id === movie.id ? { ...m, telegramOpensCount: m.telegramOpensCount + 1 } : m
            )
          );
        } catch {
          notify(
            lang === 'uz'
              ? 'Tarmoq xatoligi. Qayta urinib koʻring.'
              : 'Ошибка сети. Попробуйте ещё раз.',
            true
          );
        }
        return;
      }

      // Admin preview outside Mini App: still require a strict individual post URL
      const parsedPost = parseTelegramPostUrl(movie.telegramPostUrl);
      if (!parsedPost || !openTelegramLinkSafe(parsedPost.normalizedUrl)) {
        notify(invalidMsg, true);
        return;
      }
      hapticImpact('medium');
      void recordMovieEvent(movie.id, 'telegram_open');
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movie.id ? { ...m, telegramOpensCount: m.telegramOpensCount + 1 } : m
        )
      );
    },
    [inMiniApp, lang, notify, t.common.error]
  );

  const handleToggleFavorite = useCallback(
    async (movie: Movie) => {
      // Mini App path (server-verified initData + subscription check)
      if (!userProfile && inMiniApp && miniAppUser) {
        const initData = getTelegramInitData();
        const isFav = miniAppUser.favoriteMovieIds.includes(movie.id);
        try {
          const resp = await fetch('/api/miniapp/favorites', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              initData,
              movieId: movie.id,
              action: isFav ? 'remove' : 'add',
            }),
          });
          const data = (await resp.json()) as { ok?: boolean; favoriteMovieIds?: string[]; error?: string };
          if (resp.status === 403) {
            setMiniAppAllowed(false);
            notify(data.error || 'Subscription required', true);
            return;
          }
          if (!resp.ok || !data.ok) {
            notify(data.error || t.common.error, true);
            return;
          }
          hapticNotify('success');
          setMiniAppUser((u) => (u ? { ...u, favoriteMovieIds: data.favoriteMovieIds || [] } : u));
          notify(isFav ? t.movie.favoriteRemoved : t.movie.favoriteAdded);
        } catch (err) {
          notify((err as Error).message, true);
        }
        return;
      }

      if (!userProfile) {
        notify(t.favorites.signInRequired, true);
        return;
      }
      if (favoriteIds.has(movie.id)) {
        try {
          await removeFavorite(userProfile.uid, movie.id);
          setFavorites((prev) => prev.filter((f) => f.movieId !== movie.id));
          notify(t.movie.favoriteRemoved);
        } catch (err) {
          notify((err as Error).message, true);
        }
        return;
      }
      const limit = userProfile.isPremium
        ? settings.premiumFavoritesLimit
        : settings.freeFavoritesLimit;
      if (favorites.length >= limit) {
        notify(t.movie.favoritesLimitReached, true);
        return;
      }
      try {
        const fav = await addFavorite(userProfile.uid, movie.id);
        setFavorites((prev) => [fav, ...prev]);
        notify(t.movie.favoriteAdded);
      } catch (err) {
        notify((err as Error).message, true);
      }
    },
    [favoriteIds, favorites.length, inMiniApp, miniAppUser, notify, settings, t, userProfile]
  );

  const handleRateMovie = useCallback(
    async (movie: Movie, stars: number) => {
      if (!userProfile && inMiniApp && miniAppUser) {
        const initData = getTelegramInitData();
        try {
          const resp = await fetch('/api/miniapp/ratings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData, movieId: movie.id, stars }),
          });
          const data = (await resp.json()) as {
            ok?: boolean;
            ratings?: MiniAppSessionUser['ratings'];
            averageRating?: number;
            ratingCount?: number;
            error?: string;
          };
          if (!resp.ok || !data.ok) {
            notify(data.error || t.common.error, true);
            return;
          }
          hapticNotify('success');
          setMiniAppUser((u) => (u ? { ...u, ratings: data.ratings || u.ratings } : u));
          if (typeof data.averageRating === 'number' && typeof data.ratingCount === 'number') {
            setMovies((prev) =>
              prev.map((m) =>
                m.id === movie.id
                  ? { ...m, averageRating: data.averageRating!, ratingCount: data.ratingCount! }
                  : m
              )
            );
          }
          notify('Bahoyingiz saqlandi!');
        } catch (err) {
          notify((err as Error).message, true);
        }
        return;
      }
      if (!userProfile) {
        notify(t.auth.signInPromptTitle, true);
        return;
      }
      try {
        const updated = await submitMovieRating(userProfile.uid, movie, stars);
        setMovies((prev) =>
          prev.map((m) => (m.id === movie.id ? { ...m, ...updated } : m))
        );
        setSelectedMovie((prev) => (prev && prev.id === movie.id ? { ...prev, ...updated } : prev));
        setRatings(await fetchRatings(500));
        notify(t.movie.ratingSaved);
      } catch (err) {
        notify((err as Error).message, true);
      }
    },
    [inMiniApp, miniAppUser, notify, t, userProfile]
  );

  const handleShareMovie = useCallback(
    async (movie: Movie) => {
      const shareUrl = `${window.location.origin}/?movie=${encodeURIComponent(movie.code)}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        notify(t.movie.copied);
      } catch {
        notify(shareUrl);
      }
    },
    [notify, t.movie.copied]
  );

  // Instant suggestions
  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    if (searchMode === 'code') {
      return movies
        .filter((m) => m.code.toLowerCase().includes(q))
        .slice(0, 6);
    }
    return movies
      .filter((m) => m.titleLowerUz.includes(q) || m.titleLowerRu.includes(q) || m.code.toLowerCase() === q)
      .slice(0, 6);
  }, [movies, searchQuery, searchMode]);

  const executeSearch = useCallback(
    (qInput: string, mode: 'title' | 'code') => {
      const trimmed = qInput.trim();
      setSearchQuery(trimmed);
      setSearchMode(mode);
      setShowSuggestions(false);
      setPage(1);
      setActiveNav('movies');

      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      const exactCodeMatch = movies.find((m) => m.code.toLowerCase() === lower);
      if (exactCodeMatch) {
        void recordMovieEvent(exactCodeMatch.id, 'search');
        if (mode === 'code') {
          setSelectedMovie(exactCodeMatch);
        }
      }
      if (userProfile) {
        void addSearchHistoryEntry(
          userProfile.uid,
          trimmed,
          mode,
          exactCodeMatch?.id
        ).then((entry) => setSearchHistory((prev) => [entry, ...prev].slice(0, 50)));
      } else if (inMiniApp) {
        const initData = getTelegramInitData();
        if (initData) {
          void fetch('/api/miniapp/search-history', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData, query: trimmed, searchType: mode }),
          }).catch(() => {});
        }
      }
    },
    [inMiniApp, movies, userProfile]
  );

  // Filtered + sorted catalog
  const filteredMovies = useMemo(() => {
    let list = [...movies];
    if (selectedCategoryId !== 'all') {
      list = list.filter((m) => m.categoryIds.includes(selectedCategoryId));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      if (searchMode === 'code') {
        list = list.filter((m) => m.code.toLowerCase() === q);
      } else {
        list = list.filter(
          (m) =>
            m.titleLowerUz.includes(q) ||
            m.titleLowerRu.includes(q) ||
            m.code.toLowerCase() === q
        );
      }
    }
    if (sortBy === 'popular') {
      list.sort((a, b) => b.viewsCount + b.telegramOpensCount * 2 - (a.viewsCount + a.telegramOpensCount * 2));
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.averageRating - a.averageRating || b.ratingCount - a.ratingCount);
    } else {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return list;
  }, [movies, searchQuery, searchMode, selectedCategoryId, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / PAGE_SIZE));
  const pagedMovies = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredMovies.slice(start, start + PAGE_SIZE);
  }, [filteredMovies, page]);

  // Curated home lists
  const featuredMovies = useMemo(() => movies.filter((m) => m.isFeatured).slice(0, 5), [movies]);
  const newReleases = useMemo(
    () => [...movies].sort((a, b) => b.releaseYear - a.releaseYear || b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    [movies]
  );
  const popularMovies = useMemo(
    () => [...movies].sort((a, b) => b.viewsCount + b.telegramOpensCount * 2 - (a.viewsCount + a.telegramOpensCount * 2)).slice(0, 5),
    [movies]
  );
  const topRatedMovies = useMemo(
    () => [...movies].filter((m) => m.ratingCount > 0).sort((a, b) => b.averageRating - a.averageRating).slice(0, 5),
    [movies]
  );
  const premiumMovies = useMemo(() => movies.filter((m) => m.isPremiumOnly).slice(0, 5), [movies]);

  const navLinks: { id: NavSection; label: string }[] = [
    { id: 'home', label: t.nav.home },
    { id: 'movies', label: t.nav.movies },
    { id: 'categories', label: t.nav.categories },
    { id: 'favorites', label: t.nav.favorites },
    { id: 'top', label: t.nav.top },
    { id: 'ratings', label: t.nav.ratings },
    { id: 'premium', label: t.nav.premium },
  ];

  const genreShowcase = [
    { id: 'action', uz: 'Jangari', ru: 'Боевик', img: CINEMA_ARTWORKS.action },
    { id: 'historical', uz: 'Tarixiy', ru: 'Исторический', img: CINEMA_ARTWORKS.historical },
    { id: 'sci-fi', uz: 'Fantastika', ru: 'Фантастика', img: CINEMA_ARTWORKS.scifi },
    { id: 'drama', uz: 'Drama', ru: 'Драма', img: CINEMA_ARTWORKS.drama },
    { id: 'horror', uz: "Qo'rqinchli", ru: 'Ужасы', img: CINEMA_ARTWORKS.horror },
  ];

  // Inside Telegram Mini App: clean focused movie catalog + mandatory subscription verification on Watch
  if (inMiniApp && miniAppChecking) {
    return (
      <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col items-center justify-center p-6">
        <FilmplayxLogo size="lg" />
        <p className="mt-3 text-sm text-[#9A9AA6]">
          {lang === 'uz' ? 'Yuklanmoqda...' : 'Загрузка...'}
        </p>
      </div>
    );
  }

  if (inMiniApp && miniAppSessionError) {
    return (
      <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col items-center justify-center p-6 text-center">
        <FilmplayxLogo size="md" />
        <p className="mt-4 max-w-sm text-sm text-[#FCA5A5]">{miniAppSessionError}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 min-h-[44px] px-6 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-xl cursor-pointer"
        >
          {lang === 'uz' ? 'Qayta urinish' : 'Повторить'}
        </button>
      </div>
    );
  }

  if (inMiniApp && !miniAppAllowed) {
    return (
      <SubscriptionGate
        lang={lang}
        userName={miniAppUser?.firstName}
        movieTitle={
          pendingWatchMovie
            ? lang === 'uz'
              ? pendingWatchMovie.titleUz
              : pendingWatchMovie.titleRu
            : undefined
        }
        missingChannels={miniAppMissingChannels}
        verifying={verifyingSub}
        errorMessage={miniAppError}
        hasPendingRequest={miniAppHasPendingRequest}
        hasConfigErrors={miniAppConfigErrors}
        onBack={() => {
          setMiniAppAllowed(true);
          setPendingWatchMovie(null);
          setMiniAppError(null);
        }}
        onVerify={() => void handleVerifyMiniAppSub()}
      />
    );
  }

  if (inMiniApp) {
    return (
      <>
        <MiniAppCatalog
          movies={movies}
          categories={categories}
          advertisements={ads}
          viewingHistory={miniAppUser?.viewingHistory || []}
          favoriteMovieIds={miniAppUser?.favoriteMovieIds || []}
          userRatings={miniAppUser?.ratings || {}}
          loading={loadingCatalog}
          checkingWatchMovieId={checkingWatchMovieId}
          onWatchMovie={(movie) => void handleMiniAppWatch(movie)}
          onToggleFavorite={(movie) => void handleToggleFavorite(movie)}
          onRateMovie={(movie, stars) => void handleRateMovie(movie, stars)}
          onAdClick={(ad) => {
            const initData = getTelegramInitData();
            if (!initData) return;
            void fetch('/api/miniapp/ad-click', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ initData, adId: ad.id }),
            }).catch(() => {});
          }}
        />
        {toast ? (
          <div
            role="status"
            className={`fixed bottom-[72px] left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-50 rounded-xl px-4 py-3 text-sm font-medium border shadow-2xl ${
              toast.isError
                ? 'bg-[#2A1014] border-[#C81E2B]/60 text-[#FECACA]'
                : 'bg-[#18181F] border-[#32323E] text-[#F5F5F7]'
            }`}
          >
            {toast.msg}
          </div>
        ) : null}
      </>
    );
  }

  // Outside Telegram: do NOT serve a separate public website catalog.
  // Show a minimal launch screen linking to Telegram, or Admin panel when explicitly opened.
  if (!inMiniApp && !adminMode && !isAdmin) {
    return (
      <TelegramLaunchScreen
        lang={lang}
        botUsername={botUsername || settings.botUsername}
        onChangeLang={handleChangeLang}
        onOpenAdmin={() => {
          setAdminMode(true);
          setActiveNav('admin');
        }}
      />
    );
  }

  if (!inMiniApp && adminMode && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-2xl bg-[#111115] border border-[#26262F] p-7 text-center">
          <div className="mb-3 flex justify-center">
            <FilmplayxLogo size="md" />
          </div>
          <h1 className="text-base font-semibold text-[#F5F5F7]">
            {lang === 'uz' ? 'Admin panelga kirish' : 'Вход в админ-панель'}
          </h1>
          <p className="mt-2 text-xs text-[#9A9AA6]">
            {lang === 'uz'
              ? 'Katalog, posterlar va majburiy kanallarni boshqarish uchun administrator akkaunti bilan kiring.'
              : 'Войдите с аккаунтом администратора для управления каталогом, постерами и каналами.'}
          </p>
          <button
            type="button"
            disabled={!authReady || signingIn}
            onClick={() => void handleSignIn()}
            className="mt-6 w-full min-h-[46px] px-5 py-3 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
          >
            {signingIn ? t.auth.signingIn : t.auth.signIn}
          </button>
          <button
            type="button"
            onClick={() => setAdminMode(false)}
            className="mt-3 text-xs text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
          >
            {lang === 'uz' ? '← Orqaga' : '← Назад'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#08080A] text-[#F5F5F7] pb-16 lg:pb-0">
      {/* Header — clean single-row 3-zone layout */}
      <header className="sticky top-0 z-40 h-16 bg-[#08080A]/90 backdrop-blur-md border-b border-[#26262F]">
        <div className="max-w-[1440px] h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveNav('home')}
            className="whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center"
          >
            <FilmplayxLogo size="md" />
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#9A9AA6]">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeNav === item.id
                    ? 'text-[#F5F5F7]'
                    : 'hover:text-[#F5F5F7]'
                }`}
              >
                {item.label}
                {activeNav === item.id ? (
                  <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#C81E2B]" />
                ) : null}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center border border-[#26262F] rounded-md overflow-hidden text-xs font-semibold">
              <button
                type="button"
                onClick={() => handleChangeLang('uz')}
                className={`px-2.5 py-1.5 transition-colors cursor-pointer ${
                  lang === 'uz' ? 'bg-[#18181F] text-[#F5F5F7]' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => handleChangeLang('ru')}
                className={`px-2.5 py-1.5 transition-colors cursor-pointer ${
                  lang === 'ru' ? 'bg-[#18181F] text-[#F5F5F7]' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                RU
              </button>
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setAdminInitialTab('overview');
                  setActiveNav('admin');
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4A84F]/50 text-[#D4A84F] text-xs font-semibold rounded-md hover:bg-[#D4A84F]/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{t.nav.admin}</span>
              </button>
            ) : null}

            {userProfile ? (
              <button
                type="button"
                onClick={() => setActiveNav('profile')}
                className="px-3.5 py-1.5 bg-[#18181F] border border-[#26262F] hover:border-[#D4A84F]/60 text-xs font-semibold text-[#F5F5F7] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {userProfile.displayName.split(' ')[0]}
              </button>
            ) : inMiniApp && miniAppUser ? (
              <button
                type="button"
                onClick={() => setActiveNav('profile')}
                className="px-3.5 py-1.5 bg-[#18181F] border border-[#26262F] text-xs font-semibold text-[#F5F5F7] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                {miniAppUser.firstName}
              </button>
            ) : (
              <button
                type="button"
                disabled={!authReady || signingIn}
                onClick={() => void handleSignIn()}
                className="px-4 py-1.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {signingIn ? t.auth.signingIn : t.auth.signIn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden w-9 h-9 flex items-center justify-center border border-[#26262F] rounded-md text-[#F5F5F7] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="lg:hidden fixed inset-x-0 top-16 z-30 bg-[#08080A] border-b border-[#26262F] px-4 py-5 space-y-2">
          {navLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`block w-full text-left py-2.5 px-3 rounded-lg text-sm font-medium ${
                activeNav === item.id ? 'bg-[#18181F] text-[#F5F5F7]' : 'text-[#9A9AA6]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setActiveNav('profile');
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2.5 px-3 rounded-lg text-sm font-medium text-[#9A9AA6]"
          >
            {t.nav.profile}
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveNav('setup');
              setMobileMenuOpen(false);
            }}
            className="block w-full text-left py-2.5 px-3 rounded-lg text-sm font-medium text-[#9A9AA6]"
          >
            {t.nav.setup}
          </button>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setActiveNav('admin');
                setMobileMenuOpen(false);
              }}
              className="block w-full text-left py-2.5 px-3 rounded-lg text-sm font-semibold text-[#D4A84F]"
            >
              {t.nav.admin}
            </button>
          ) : null}
          <div className="pt-3 border-t border-[#26262F] flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleChangeLang('uz')}
              className={`px-3 py-1.5 rounded text-xs font-semibold ${
                lang === 'uz' ? 'bg-[#C81E2B] text-white' : 'bg-[#111115] text-[#9A9AA6]'
              }`}
            >
              Oʻzbekcha
            </button>
            <button
              type="button"
              onClick={() => handleChangeLang('ru')}
              className={`px-3 py-1.5 rounded text-xs font-semibold ${
                lang === 'ru' ? 'bg-[#C81E2B] text-white' : 'bg-[#111115] text-[#9A9AA6]'
              }`}
            >
              Русский
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1">
        {activeNav === 'home' ? (
          <div>
            {/* Hero Section */}
            <section className="relative overflow-hidden border-b border-[#26262F]">
              <img
                src={CINEMA_ARTWORKS.hero}
                alt="FILMPLAYX Cinema Hall"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#08080A] via-[#08080A]/82 to-[#08080A]/45" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08080A] via-transparent to-[#08080A]/60" />

              <div className="relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold tracking-wider text-[#D4A84F]">
                    {t.hero.kicker}
                  </p>
                  <h1 className="mt-3 font-display text-4xl sm:text-6xl font-bold tracking-tight text-[#F5F5F7] leading-[1.05]">
                    {t.hero.title}
                  </h1>
                  <p className="mt-5 text-[15px] sm:text-base text-[#F5F5F7]/75 leading-relaxed max-w-[58ch]">
                    {t.hero.subtitle}
                  </p>

                  {/* Dual Search Bar */}
                  <div className="mt-8 relative">
                    <div className="flex items-center gap-1 mb-2.5">
                      <button
                        type="button"
                        onClick={() => setSearchMode('title')}
                        className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                          searchMode === 'title'
                            ? 'bg-[#C81E2B] text-white'
                            : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                        }`}
                      >
                        {t.hero.searchByTitle}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSearchMode('code')}
                        className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                          searchMode === 'code'
                            ? 'bg-[#C81E2B] text-white'
                            : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                        }`}
                      >
                        {t.hero.searchByCode}
                      </button>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        executeSearch(searchQuery, searchMode);
                      }}
                      className="flex items-center bg-[#111115]/95 border border-[#26262F] focus-within:border-[#D4A84F] rounded-lg overflow-hidden"
                    >
                      <Search className="w-4 h-4 text-[#9A9AA6] ml-4 shrink-0" />
                      <input
                        type="text"
                        value={searchQuery}
                        onFocus={() => setShowSuggestions(true)}
                        onBlur={() => window.setTimeout(() => setShowSuggestions(false), 180)}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setShowSuggestions(true);
                        }}
                        placeholder={t.hero.searchPlaceholder}
                        className="flex-1 px-3 py-3.5 bg-transparent text-sm text-[#F5F5F7] placeholder:text-[#9A9AA6]/75 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-5 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.hero.searchBtn}
                      </button>
                    </form>

                    {showSuggestions && suggestions.length > 0 ? (
                      <div className="absolute left-0 right-0 mt-1.5 bg-[#111115] border border-[#26262F] rounded-lg overflow-hidden z-20 shadow-2xl">
                        {suggestions.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onMouseDown={() => handleOpenMovie(m)}
                            className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-[#18181F] transition-colors cursor-pointer"
                          >
                            <span className="text-sm text-[#F5F5F7] truncate">
                              {lang === 'uz' ? m.titleUz : m.titleRu}
                            </span>
                            <span className="font-mono text-xs text-[#D4A84F] ml-3 tabular-nums">
                              {m.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-4 text-sm">
                    <button
                      type="button"
                      onClick={() => setActiveNav('movies')}
                      className="text-[#F5F5F7] hover:text-[#D4A84F] underline underline-offset-4 transition-colors cursor-pointer"
                    >
                      {t.hero.exploreCatalog}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveNav('setup')}
                      className="text-[#9A9AA6] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                    >
                      {t.hero.botDocs}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-width real KPI strip */}
            <section className="border-b border-[#26262F] bg-[#0B0B0E]">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { label: t.hero.statMovies, value: movies.length },
                  { label: t.hero.statCategories, value: categories.length || 14 },
                  { label: t.hero.statChannels, value: channels.filter((c) => c.isEnabled).length },
                  { label: t.hero.statRatings, value: ratings.length },
                ].map((stat) => (
                  <div key={stat.label}>
                    <div className="text-xs text-[#9A9AA6]">{stat.label}</div>
                    <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold text-[#F5F5F7] tabular-nums">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Active Ad Banner (hidden for Premium users when enabled) */}
            {activeAd ? (
              <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-10">
                <div className="rounded-xl bg-[#111115] border border-[#26262F] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-medium text-[#D4A84F] mb-1">
                      {t.sections.sponsored}
                    </div>
                    <h3 className="text-base font-semibold text-[#F5F5F7]">
                      {lang === 'uz' ? activeAd.titleUz : activeAd.titleRu}
                    </h3>
                    {activeAd.bodyUz || activeAd.bodyRu ? (
                      <p className="text-sm text-[#9A9AA6] mt-0.5">
                        {lang === 'uz' ? activeAd.bodyUz : activeAd.bodyRu}
                      </p>
                    ) : null}
                  </div>
                  {activeAd.targetUrl && activeAd.targetUrl.startsWith('https://') ? (
                    <a
                      href={activeAd.targetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void trackAdMetric(activeAd.id, 'clicksCount')}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4A84F] hover:bg-[#c19740] text-[#08080A] text-xs font-bold rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>
                        {(lang === 'uz' ? activeAd.buttonLabelUz : activeAd.buttonLabelRu) ||
                          t.common.openTelegram}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : null}
                </div>
              </section>
            ) : null}

            {/* Curated Genre Visual Showcase (uses generated local cinema posters) */}
            <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
              <div className="flex items-end justify-between mb-6">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7]">
                  {t.sections.genreShowcase}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveNav('categories')}
                  className="text-xs font-semibold text-[#D4A84F] hover:underline cursor-pointer"
                >
                  {t.common.all}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {genreShowcase.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(g.id);
                      setPage(1);
                      setActiveNav('movies');
                    }}
                    className="group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#111115] border border-[#26262F] hover:border-[#D4A84F]/60 transition-colors text-left cursor-pointer"
                  >
                    <img
                      src={g.img}
                      alt={lang === 'uz' ? g.uz : g.ru}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/90 via-[#08080A]/25 to-transparent" />
                    <div className="absolute bottom-4 left-4 right-4">
                      <div className="font-display text-xl sm:text-2xl font-bold text-[#F5F5F7]">
                        {lang === 'uz' ? g.uz : g.ru}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Real Catalog Sections or Empty State */}
            {loadingCatalog ? (
              <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-16">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="aspect-[3/4] rounded-lg bg-[#111115] border border-[#26262F] animate-pulse"
                    />
                  ))}
                </div>
              </section>
            ) : movies.length === 0 ? (
              <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pb-20">
                <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 sm:p-14 text-center max-w-2xl mx-auto">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7]">
                    {t.movie.noMoviesTitle}
                  </h2>
                  <p className="mt-3 text-sm text-[#9A9AA6] leading-relaxed">
                    {t.movie.noMoviesBody}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAdminInitialTab('addMovie');
                          setActiveNav('admin');
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{t.movie.addFirstMovie}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setActiveNav('setup')}
                      className="px-5 py-2.5 border border-[#26262F] hover:border-[#D4A84F] text-sm font-semibold text-[#F5F5F7] rounded-lg transition-colors cursor-pointer"
                    >
                      {t.hero.botDocs}
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 space-y-14 pb-20">
                {featuredMovies.length > 0 ? (
                  <section>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] mb-5">
                      {t.sections.featured}
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                      {featuredMovies.map((m) => (
                        <MovieCard
                          key={m.id}
                          movie={m}
                          lang={lang}
                          categories={categories}
                          isFavorite={favoriteIds.has(m.id)}
                          onOpen={handleOpenMovie}
                          onWatch={(mv) => void handleWatchTelegram(mv)}
                          onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                <section>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] mb-5">
                    {t.sections.newReleases}
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                    {newReleases.map((m) => (
                      <MovieCard
                        key={m.id}
                        movie={m}
                        lang={lang}
                        categories={categories}
                        isFavorite={favoriteIds.has(m.id)}
                        onOpen={handleOpenMovie}
                        onWatch={(mv) => void handleWatchTelegram(mv)}
                        onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
                      />
                    ))}
                  </div>
                </section>

                <section>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] mb-5">
                    {t.sections.popular}
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                    {popularMovies.map((m) => (
                      <MovieCard
                        key={m.id}
                        movie={m}
                        lang={lang}
                        categories={categories}
                        isFavorite={favoriteIds.has(m.id)}
                        onOpen={handleOpenMovie}
                        onWatch={(mv) => void handleWatchTelegram(mv)}
                        onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
                      />
                    ))}
                  </div>
                </section>

                {topRatedMovies.length > 0 ? (
                  <section>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] mb-5">
                      {t.sections.topRated}
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                      {topRatedMovies.map((m) => (
                        <MovieCard
                          key={m.id}
                          movie={m}
                          lang={lang}
                          categories={categories}
                          isFavorite={favoriteIds.has(m.id)}
                          onOpen={handleOpenMovie}
                          onWatch={(mv) => void handleWatchTelegram(mv)}
                          onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                {premiumMovies.length > 0 ? (
                  <section className="pt-4 border-t border-[#26262F]">
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#D4A84F]">
                        {t.sections.premiumSection}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveNav('premium')}
                        className="text-xs font-semibold text-[#F5F5F7] hover:text-[#D4A84F] cursor-pointer"
                      >
                        {t.movie.goToPremium}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                      {premiumMovies.map((m) => (
                        <MovieCard
                          key={m.id}
                          movie={m}
                          lang={lang}
                          categories={categories}
                          isFavorite={favoriteIds.has(m.id)}
                          onOpen={handleOpenMovie}
                          onWatch={(mv) => void handleWatchTelegram(mv)}
                          onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {activeNav === 'movies' ? (
          <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5F5F7]">
                  {searchQuery ? t.search.resultsFor : t.sections.allMovies}
                </h1>
                <p className="mt-1 text-sm text-[#9A9AA6] tabular-nums">
                  {filteredMovies.length} {t.hero.statMovies.toLowerCase()}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedCategoryId}
                  onChange={(e) => {
                    setSelectedCategoryId(e.target.value);
                    setPage(1);
                  }}
                  className="px-3 py-2 bg-[#111115] border border-[#26262F] rounded-lg text-xs text-[#F5F5F7]"
                >
                  <option value="all">{t.search.allCategories}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'uz' ? c.nameUz : c.nameRu}
                    </option>
                  ))}
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'popular' | 'rating')}
                  className="px-3 py-2 bg-[#111115] border border-[#26262F] rounded-lg text-xs text-[#F5F5F7]"
                >
                  <option value="newest">{t.search.sortNewest}</option>
                  <option value="popular">{t.search.sortPopular}</option>
                  <option value="rating">{t.search.sortRating}</option>
                </select>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeSearch(searchQuery, searchMode);
              }}
              className="mb-8 flex flex-wrap gap-2 max-w-2xl"
            >
              <div className="flex-1 min-w-[220px] flex items-center bg-[#111115] border border-[#26262F] rounded-lg overflow-hidden">
                <Search className="w-4 h-4 text-[#9A9AA6] ml-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.hero.searchPlaceholder}
                  className="flex-1 px-3 py-2.5 bg-transparent text-sm text-[#F5F5F7] focus:outline-none"
                />
              </div>
              <div className="flex items-center p-1 bg-[#111115] border border-[#26262F] rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setSearchMode('title')}
                  className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                    searchMode === 'title' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6]'
                  }`}
                >
                  {t.hero.searchByTitle}
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('code')}
                  className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                    searchMode === 'code' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6]'
                  }`}
                >
                  {t.hero.searchByCode}
                </button>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {t.hero.searchBtn}
              </button>
            </form>

            {pagedMovies.length === 0 ? (
              <div className="rounded-xl bg-[#111115] border border-[#26262F] p-12 text-center max-w-lg mx-auto">
                <h2 className="text-lg font-semibold text-[#F5F5F7]">
                  {searchQuery ? t.search.noResultsTitle : t.movie.noMoviesTitle}
                </h2>
                <p className="mt-2 text-sm text-[#9A9AA6]">
                  {searchQuery ? t.search.noResultsBody : t.movie.noMoviesBody}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-5">
                  {pagedMovies.map((m) => (
                    <MovieCard
                      key={m.id}
                      movie={m}
                      lang={lang}
                      categories={categories}
                      isFavorite={favoriteIds.has(m.id)}
                      onOpen={handleOpenMovie}
                      onWatch={(mv) => void handleWatchTelegram(mv)}
                      onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
                    />
                  ))}
                </div>
                {totalPages > 1 ? (
                  <div className="mt-10 flex items-center justify-center gap-4 text-sm">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-2 border border-[#26262F] rounded-lg disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      {t.search.prev}
                    </button>
                    <span className="font-mono text-xs text-[#9A9AA6] tabular-nums">
                      {t.search.page} {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-3 py-2 border border-[#26262F] rounded-lg disabled:opacity-40 cursor-pointer"
                    >
                      {t.search.next}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </section>
        ) : null}

        {activeNav === 'categories' ? (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5F5F7] mb-8">
              {t.sections.categories}
            </h1>
            {categories.length === 0 ? (
              <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 text-center">
                <p className="text-sm text-[#9A9AA6]">
                  {lang === 'uz'
                    ? 'Kategoriyalar hali yaratilmagan. Admin → Kategoriyalar boʻlimidan 14 ta standart kategoriyani qoʻshing.'
                    : 'Категории ещё не созданы. Добавьте 14 базовых категорий в разделе Админ → Категории.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {categories.map((cat) => {
                  const count = movies.filter((m) => m.categoryIds.includes(cat.id)).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(cat.id);
                        setPage(1);
                        setActiveNav('movies');
                      }}
                      className="p-5 rounded-xl bg-[#111115] border border-[#26262F] hover:border-[#D4A84F]/60 text-left transition-colors cursor-pointer"
                    >
                      <div className="text-base font-semibold text-[#F5F5F7]">
                        {lang === 'uz' ? cat.nameUz : cat.nameRu}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#9A9AA6] tabular-nums">
                        <span>{count} {t.hero.statMovies.toLowerCase()}</span>
                        {cat.isPremiumOnly ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#D4A84F]">Premium</span>
                          </>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {activeNav === 'favorites' ? (
          <FavoritesView
            t={t}
            lang={lang}
            user={userProfile}
            miniAppUser={miniAppUser}
            movies={movies}
            favoriteIds={favoriteIds}
            categories={categories}
            onSignIn={() => void handleSignIn()}
            onOpenMovie={handleOpenMovie}
            onWatchMovie={(mv) => void handleWatchTelegram(mv)}
            onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
          />
        ) : null}

        {activeNav === 'top' ? (
          <TopMoviesView
            t={t}
            lang={lang}
            movies={movies}
            events={events}
            categories={categories}
            favoriteIds={favoriteIds}
            onOpenMovie={handleOpenMovie}
            onWatchMovie={(mv) => void handleWatchTelegram(mv)}
            onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
          />
        ) : null}

        {activeNav === 'ratings' ? (
          <RatingsView
            t={t}
            lang={lang}
            movies={movies}
            categories={categories}
            favoriteIds={favoriteIds}
            userStarsByMovie={userStarsByMovie}
            onOpenMovie={handleOpenMovie}
            onWatchMovie={(mv) => void handleWatchTelegram(mv)}
            onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
          />
        ) : null}

        {activeNav === 'premium' ? (
          <PremiumView
            t={t}
            lang={lang}
            user={userProfile}
            plans={plans}
            userPayments={userPayments}
            onSignIn={() => void handleSignIn()}
            onSubmitPayment={async (plan, method, note) => {
              if (!userProfile) return;
              const rec = await submitPaymentRequest(userProfile.uid, plan, method, note);
              setUserPayments((prev) => [rec, ...prev]);
              notify(t.premium.paymentSubmitted);
            }}
          />
        ) : null}

        {activeNav === 'profile' ? (
          <ProfileView
            t={t}
            lang={lang}
            user={userProfile}
            miniAppUser={miniAppUser}
            favoritesCount={favoriteIds.size}
            searchHistory={searchHistory}
            settings={settings}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onChangeLang={handleChangeLang}
            onNavigate={setActiveNav}
            onSaveProfile={async (patch) => {
              if (!userProfile) return;
              await updateUserProfile(userProfile.uid, patch);
              setUserProfile({ ...userProfile, ...patch });
              notify(t.profile.profileSaved);
            }}
            onClearHistory={async () => {
              await clearUserSearchHistory(searchHistory);
              setSearchHistory([]);
            }}
            onRunSearch={(q, mode) => executeSearch(q, mode)}
          />
        ) : null}

        {activeNav === 'setup' ? <TelegramSetupView lang={lang} /> : null}

        {activeNav === 'admin' ? (
          <AdminDashboard
            t={t}
            lang={lang}
            isAdmin={isAdmin}
            user={userProfile}
            movies={movies}
            categories={categories}
            channels={channels}
            plans={plans}
            ads={ads}
            ratings={ratings}
            events={events}
            settings={settings}
            onRefreshAll={loadPublicCatalog}
            onNotify={notify}
            initialTab={adminInitialTab}
          />
        ) : null}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#26262F] bg-[#0B0B0E] pt-10 pb-24 lg:pb-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <FilmplayxLogo size="sm" />
            <p className="mt-1 text-xs text-[#9A9AA6] max-w-sm">{t.footer.tagline}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#9A9AA6]">
            <button
              type="button"
              onClick={() => setActiveNav('setup')}
              className="hover:text-[#F5F5F7] cursor-pointer"
            >
              {t.nav.setup}
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('top')}
              className="hover:text-[#F5F5F7] cursor-pointer"
            >
              {t.nav.top}
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('ratings')}
              className="hover:text-[#F5F5F7] cursor-pointer"
            >
              {t.nav.ratings}
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('premium')}
              className="hover:text-[#F5F5F7] cursor-pointer"
            >
              {t.nav.premium}
            </button>
            {isAdmin ? (
              <button
                type="button"
                onClick={() => setActiveNav('admin')}
                className="text-[#D4A84F] hover:underline cursor-pointer"
              >
                {t.nav.admin}
              </button>
            ) : null}
            <span>{t.footer.copyright}</span>
          </div>
        </div>
      </footer>

      {/* Mobile & Telegram Mini App Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#08080A]/95 backdrop-blur-md border-t border-[#26262F] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 max-w-xl mx-auto">
          {(
            [
              { id: 'home', label: t.nav.home, Icon: Home },
              { id: 'movies', label: t.hero.searchBtn, Icon: Search },
              { id: 'categories', label: t.nav.categories, Icon: Grid },
              { id: 'favorites', label: t.nav.favorites, Icon: Heart },
              { id: 'profile', label: t.nav.profile, Icon: UserIcon },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeNav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  hapticImpact('light');
                  setActiveNav(id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[52px] px-1 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-[#C81E2B]' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate max-w-full">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Movie Detail Modal */}
      {selectedMovie ? (
        <MovieDetailModal
          movie={selectedMovie}
          t={t}
          lang={lang}
          categories={categories}
          isFavorite={favoriteIds.has(selectedMovie.id)}
          userRating={userRatingMap.get(selectedMovie.id)}
          canAccessPremium={canAccessPremium}
          onClose={() => setSelectedMovie(null)}
          onToggleFavorite={(mv) => void handleToggleFavorite(mv)}
          onRate={handleRateMovie}
          onWatchTelegram={(mv) => void handleWatchTelegram(mv)}
          onGoPremium={() => {
            setSelectedMovie(null);
            setActiveNav('premium');
          }}
          onShare={(mv) => void handleShareMovie(mv)}
        />
      ) : null}

      {/* Subtle Toast Notification */}
      {toast ? (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-5 right-4 lg:right-5 left-4 sm:left-auto z-[60] max-w-sm px-4 py-3 rounded-lg border text-sm shadow-2xl ${
            toast.isError
              ? 'bg-[#2A1014] border-[#C81E2B] text-[#F5F5F7]'
              : 'bg-[#18181F] border-[#D4A84F]/60 text-[#F5F5F7]'
          }`}
        >
          {toast.msg}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlayxApp />
    </ErrorBoundary>
  );
}
