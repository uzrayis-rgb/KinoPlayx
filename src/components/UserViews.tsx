import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Heart,
  History,
  Lock,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import type {
  AppLanguage,
  Category,
  Movie,
  MovieStatisticEvent,
  PaymentRecord,
  PremiumPlan,
  SearchHistoryEntry,
  SystemSettings,
  UserProfile,
} from '../lib/types';
import type { Translations } from '../lib/i18n';
import { MovieCard } from './MovieCard';

/* ===================== FAVORITES VIEW ===================== */
interface FavoritesViewProps {
  t: Translations;
  lang: AppLanguage;
  user: UserProfile | null;
  movies: Movie[];
  favoriteIds: Set<string>;
  categories: Category[];
  onSignIn: () => void;
  onOpenMovie: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
}

export function FavoritesView({
  t,
  lang,
  user,
  movies,
  favoriteIds,
  categories,
  onSignIn,
  onOpenMovie,
  onToggleFavorite,
}: FavoritesViewProps) {
  const favMovies = useMemo(
    () => movies.filter((m) => favoriteIds.has(m.id)),
    [movies, favoriteIds]
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5F5F7]">
          {t.favorites.title}
        </h1>
        <p className="mt-2 text-sm text-[#9A9AA6]">{t.favorites.subtitle}</p>
      </div>

      {!user ? (
        <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 text-center max-w-lg mx-auto">
          <Heart className="w-8 h-8 text-[#C81E2B] mx-auto mb-3" />
          <p className="text-sm text-[#9A9AA6] mb-5">{t.favorites.signInRequired}</p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {t.auth.signIn}
          </button>
        </div>
      ) : favMovies.length === 0 ? (
        <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 text-center max-w-lg mx-auto">
          <Heart className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-[#F5F5F7]">{t.favorites.emptyTitle}</h2>
          <p className="mt-2 text-sm text-[#9A9AA6]">{t.favorites.emptyBody}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {favMovies.map((m) => (
            <MovieCard
              key={m.id}
              movie={m}
              lang={lang}
              categories={categories}
              isFavorite
              onOpen={onOpenMovie}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/* ===================== TOP MOVIES VIEW ===================== */
type TopTab = 'weekly' | 'monthly' | 'allTime' | 'mostSearched' | 'highestRated' | 'recentlyAdded';

interface TopMoviesViewProps {
  t: Translations;
  lang: AppLanguage;
  movies: Movie[];
  events: MovieStatisticEvent[];
  categories: Category[];
  favoriteIds: Set<string>;
  onOpenMovie: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
}

export function TopMoviesView({
  t,
  lang,
  movies,
  events,
  categories,
  favoriteIds,
  onOpenMovie,
  onToggleFavorite,
}: TopMoviesViewProps) {
  const [tab, setTab] = useState<TopTab>('weekly');

  const ranked = useMemo(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 86400000;
    const monthAgo = now - 30 * 86400000;
    const movieMap = new Map(movies.map((m) => [m.id, m]));

    if (tab === 'weekly' || tab === 'monthly') {
      const cutoff = tab === 'weekly' ? weekAgo : monthAgo;
      const counts = new Map<string, number>();
      for (const ev of events) {
        if (new Date(ev.createdAt).getTime() >= cutoff && movieMap.has(ev.movieId)) {
          counts.set(ev.movieId, (counts.get(ev.movieId) || 0) + (ev.eventType === 'telegram_open' ? 3 : 1));
        }
      }
      const list = [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => movieMap.get(id)!)
        .slice(0, 10);
      if (list.length > 0) return list;
      return [...movies]
        .sort((a, b) => b.viewsCount + b.telegramOpensCount * 2 - (a.viewsCount + a.telegramOpensCount * 2))
        .slice(0, 10);
    }
    if (tab === 'allTime') {
      return [...movies]
        .sort((a, b) => b.viewsCount + b.telegramOpensCount * 2 - (a.viewsCount + a.telegramOpensCount * 2))
        .slice(0, 10);
    }
    if (tab === 'mostSearched') {
      return [...movies].sort((a, b) => b.searchHitsCount - a.searchHitsCount).slice(0, 10);
    }
    if (tab === 'highestRated') {
      return [...movies]
        .filter((m) => m.ratingCount > 0)
        .sort((a, b) => b.averageRating - a.averageRating || b.ratingCount - a.ratingCount)
        .slice(0, 10);
    }
    return [...movies].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10);
  }, [tab, movies, events]);

  const tabs: { id: TopTab; label: string }[] = [
    { id: 'weekly', label: t.top.weekly },
    { id: 'monthly', label: t.top.monthly },
    { id: 'allTime', label: t.top.allTime },
    { id: 'mostSearched', label: t.top.mostSearched },
    { id: 'highestRated', label: t.top.highestRated },
    { id: 'recentlyAdded', label: t.top.recentlyAdded },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5F5F7]">
          {t.top.title}
        </h1>
        <p className="mt-2 text-sm text-[#9A9AA6]">{t.top.subtitle}</p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-[#111115] border border-[#26262F] rounded-lg overflow-x-auto no-scrollbar mb-8 w-fit max-w-full">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === item.id
                ? 'bg-[#C81E2B] text-white'
                : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {ranked.length === 0 ? (
        <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 text-center">
          <p className="text-sm text-[#9A9AA6]">{t.top.noData}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {ranked.map((m, idx) => (
            <MovieCard
              key={m.id}
              movie={m}
              lang={lang}
              categories={categories}
              isFavorite={favoriteIds.has(m.id)}
              onOpen={onOpenMovie}
              onToggleFavorite={onToggleFavorite}
              rank={idx + 1}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/* ===================== PREMIUM VIEW ===================== */
interface PremiumViewProps {
  t: Translations;
  lang: AppLanguage;
  user: UserProfile | null;
  plans: PremiumPlan[];
  userPayments: PaymentRecord[];
  onSignIn: () => void;
  onSubmitPayment: (plan: PremiumPlan, method: string, note: string) => Promise<void>;
}

export function PremiumView({
  t,
  lang,
  user,
  plans,
  userPayments,
  onSignIn,
  onSubmitPayment,
}: PremiumViewProps) {
  const [selectedPlan, setSelectedPlan] = useState<PremiumPlan | null>(null);
  const [method, setMethod] = useState('Click');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activePlans = plans.filter((p) => p.isActive);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || submitting) return;
    setSubmitting(true);
    try {
      await onSubmitPayment(selectedPlan, method, note);
      setSelectedPlan(null);
      setNote('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold tracking-wider text-[#D4A84F]">PLAYX KINO</p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-[#F5F5F7]">
          {t.premium.title}
        </h1>
        <p className="mt-3 text-[15px] text-[#9A9AA6] leading-relaxed">
          {t.premium.subtitle}
        </p>
        {user?.isPremium && user.premiumUntil ? (
          <div className="mt-4 inline-flex items-center gap-2 text-sm text-[#D4A84F] font-medium">
            <Crown className="w-4 h-4" />
            <span>
              {t.premium.activeUntil}: {new Date(user.premiumUntil).toLocaleDateString()}
            </span>
          </div>
        ) : null}
      </div>

      {/* Perks */}
      <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 border-y border-[#26262F] py-8">
        {[t.premium.perk1, t.premium.perk2, t.premium.perk3, t.premium.perk4].map((perk, idx) => (
          <div key={perk} className="flex flex-col">
            <span className="font-mono text-xs text-[#D4A84F] tabular-nums">0{idx + 1}</span>
            <p className="mt-2 text-sm text-[#F5F5F7]/90 leading-relaxed">{perk}</p>
          </div>
        ))}
      </div>

      {/* Plans */}
      <div className="mt-10">
        {activePlans.length === 0 ? (
          <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10 text-center">
            <Lock className="w-7 h-7 text-[#9A9AA6] mx-auto mb-3" />
            <p className="text-sm text-[#9A9AA6]">{t.premium.noPlans}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {activePlans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-xl bg-[#111115] border border-[#26262F] hover:border-[#D4A84F]/60 transition-colors p-6"
              >
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#F5F5F7]">
                    {lang === 'uz' ? plan.nameUz : plan.nameRu}
                  </h2>
                  <p className="mt-2 text-sm text-[#9A9AA6] leading-relaxed">
                    {lang === 'uz' ? plan.descriptionUz : plan.descriptionRu}
                  </p>
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="font-mono text-3xl font-semibold text-[#F5F5F7] tabular-nums">
                      {plan.priceUzs.toLocaleString()}
                    </span>
                    <span className="text-xs text-[#9A9AA6]">
                      {t.premium.uzs} / {plan.durationDays} {t.premium.days}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => (user ? setSelectedPlan(plan) : onSignIn())}
                  className="mt-8 w-full py-3 bg-[#D4A84F] hover:bg-[#c29740] text-[#08080A] text-sm font-bold rounded-lg transition-colors cursor-pointer"
                >
                  {t.premium.selectPlan}
                </button>
              </div>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-[#9A9AA6]">{t.premium.pendingNotice}</p>
      </div>

      {/* User payment history */}
      {user && userPayments.length > 0 ? (
        <div className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-[#F5F5F7] mb-4">
            {t.premium.myPayments}
          </h2>
          <div className="overflow-x-auto rounded-xl border border-[#26262F] bg-[#111115]">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#26262F] text-xs text-[#9A9AA6]">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">{t.premium.paymentMethod}</th>
                  <th className="py-3 px-4 text-right">{t.premium.uzs}</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26262F]">
                {userPayments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-3 px-4 font-mono text-xs text-[#9A9AA6]">{pay.id}</td>
                    <td className="py-3 px-4 text-[#F5F5F7]">{pay.method}</td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-[#F5F5F7]">
                      {pay.amountUzs.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          pay.status === 'verified'
                            ? 'text-emerald-400'
                            : pay.status === 'rejected'
                            ? 'text-red-400'
                            : 'text-[#D4A84F]'
                        }
                      >
                        {pay.status === 'verified'
                          ? t.premium.statusVerified
                          : pay.status === 'rejected'
                          ? t.premium.statusRejected
                          : t.premium.statusPending}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Payment request modal */}
      {selectedPlan ? (
        <div className="fixed inset-0 z-50 bg-[#08080A]/85 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="w-full max-w-md rounded-xl bg-[#111115] border border-[#26262F] p-6"
          >
            <h2 className="font-display text-2xl font-bold text-[#F5F5F7]">
              {t.premium.paymentModalTitle}
            </h2>
            <p className="mt-1 text-sm text-[#D4A84F]">
              {lang === 'uz' ? selectedPlan.nameUz : selectedPlan.nameRu} —{' '}
              {selectedPlan.priceUzs.toLocaleString()} {t.premium.uzs}
            </p>
            <div className="mt-5 space-y-4">
              <div>
                <label className="block text-xs text-[#9A9AA6] mb-1.5">
                  {t.premium.paymentMethod}
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                >
                  <option value="Click">Click</option>
                  <option value="Payme">Payme</option>
                  <option value="Uzcard / Humo">Uzcard / Humo</option>
                  <option value="Telegram Stars">Telegram Stars</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9A9AA6] mb-1.5">
                  {t.premium.referenceNote}
                </label>
                <input
                  type="text"
                  required
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.premium.referencePlaceholder}
                  maxLength={300}
                  className="w-full px-3.5 py-2.5 bg-[#08080A] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
                />
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="px-4 py-2 text-sm text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {t.premium.submitPayment}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}

/* ===================== PROFILE VIEW ===================== */
interface ProfileViewProps {
  t: Translations;
  lang: AppLanguage;
  user: UserProfile | null;
  favoritesCount: number;
  searchHistory: SearchHistoryEntry[];
  settings: SystemSettings;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'username' | 'telegramId' | 'language'>>) => Promise<void>;
  onClearHistory: () => Promise<void>;
  onRunSearch: (query: string, type: 'title' | 'code') => void;
  onChangeLang: (l: AppLanguage) => void;
}

export function ProfileView({
  t,
  lang,
  user,
  favoritesCount,
  searchHistory,
  settings,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onClearHistory,
  onRunSearch,
  onChangeLang,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [telegramId, setTelegramId] = useState(user?.telegramId || '');
  const [saving, setSaving] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="rounded-xl bg-[#111115] border border-[#26262F] p-10">
          <UserIcon className="w-9 h-9 text-[#D4A84F] mx-auto mb-3" />
          <h1 className="font-display text-3xl font-bold text-[#F5F5F7]">
            {t.auth.signInPromptTitle}
          </h1>
          <p className="mt-3 text-sm text-[#9A9AA6] leading-relaxed">
            {t.auth.signInPromptBody}
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-6 py-3 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {t.auth.signIn}
          </button>
        </div>
      </section>
    );
  }

  const refUrl = settings.botUsername
    ? `https://t.me/${settings.botUsername.replace(/^@/, '')}?start=ref_${user.referralCode}`
    : `${window.location.origin}/?ref=${user.referralCode}`;

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(refUrl);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile({ displayName, username, telegramId, language: lang });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[#26262F]">
        <div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F5F5F7]">
            {user.displayName}
          </h1>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-[#9A9AA6]">
            <span>{user.isPremium ? t.auth.premiumBadge : t.auth.memberBadge}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t.profile.joinedAt}: {new Date(user.createdAt).toLocaleDateString()}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="px-4 py-2 border border-[#26262F] hover:border-[#C81E2B] text-sm text-[#F5F5F7] rounded-lg transition-colors cursor-pointer"
        >
          {t.auth.signOut}
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-4 py-6 border-b border-[#26262F]">
        <div>
          <div className="text-xs text-[#9A9AA6]">{t.profile.favoritesCount}</div>
          <div className="mt-1 font-mono text-2xl text-[#F5F5F7] tabular-nums">{favoritesCount}</div>
        </div>
        <div>
          <div className="text-xs text-[#9A9AA6]">{t.profile.invitedCount}</div>
          <div className="mt-1 font-mono text-2xl text-[#F5F5F7] tabular-nums">{user.referralCount}</div>
        </div>
        <div>
          <div className="text-xs text-[#9A9AA6]">{t.profile.membership}</div>
          <div className="mt-1 text-base font-semibold text-[#D4A84F]">
            {user.isPremium ? t.auth.premiumBadge : t.common.freeAccess}
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form onSubmit={(e) => void handleSave(e)} className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#F5F5F7]">
            {t.profile.title}
          </h2>
          <div>
            <label className="block text-xs text-[#9A9AA6] mb-1.5">{t.profile.displayName}</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={100}
              className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9A9AA6] mb-1.5">{t.profile.username}</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={64}
              className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9A9AA6] mb-1.5">
              {t.profile.telegramId} ({t.common.optional})
            </label>
            <input
              type="text"
              value={telegramId}
              onChange={(e) => setTelegramId(e.target.value)}
              placeholder="e.g. 123456789"
              maxLength={64}
              className="w-full px-3.5 py-2.5 bg-[#111115] border border-[#26262F] rounded-lg text-sm font-mono text-[#F5F5F7] focus:outline-none focus:border-[#D4A84F]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9A9AA6] mb-1.5">{t.profile.languagePref}</label>
            <div className="inline-flex gap-1 p-1 bg-[#111115] border border-[#26262F] rounded-lg">
              <button
                type="button"
                onClick={() => onChangeLang('uz')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === 'uz' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                Oʻzbekcha
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('ru')}
                className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === 'ru' ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                Русский
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {t.profile.saveProfile}
          </button>
        </form>

        <div className="lg:col-span-6 space-y-8">
          {/* Referral panel */}
          <div className="rounded-xl bg-[#111115] border border-[#26262F] p-6">
            <h2 className="font-display text-2xl font-semibold text-[#F5F5F7]">
              {t.profile.referralTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#9A9AA6]">{t.profile.referralSubtitle}</p>
            <label className="block text-xs text-[#9A9AA6] mt-4 mb-1.5">
              {t.profile.referralLink}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={refUrl}
                className="flex-1 px-3 py-2 bg-[#08080A] border border-[#26262F] rounded-lg text-xs font-mono text-[#F5F5F7]"
              />
              <button
                type="button"
                onClick={() => void handleCopyRef()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#D4A84F] hover:bg-[#c19740] text-[#08080A] text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRef ? 'OK' : t.profile.copyLink}</span>
              </button>
            </div>
          </div>

          {/* Search history */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-xl font-semibold text-[#F5F5F7] flex items-center gap-2">
                <History className="w-4 h-4 text-[#9A9AA6]" />
                <span>{t.profile.searchHistoryTitle}</span>
              </h2>
              {searchHistory.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void onClearHistory()}
                  className="inline-flex items-center gap-1 text-xs text-[#9A9AA6] hover:text-[#C81E2B] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.search.clearHistory}</span>
                </button>
              ) : null}
            </div>
            {searchHistory.length === 0 ? (
              <p className="text-sm text-[#9A9AA6]">{t.profile.noHistory}</p>
            ) : (
              <div className="divide-y divide-[#26262F] border-y border-[#26262F]">
                {searchHistory.slice(0, 12).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onRunSearch(h.query, h.searchType)}
                    className="w-full py-2.5 flex items-center justify-between text-left hover:text-[#D4A84F] transition-colors cursor-pointer"
                  >
                    <span className="text-sm text-[#F5F5F7]">{h.query}</span>
                    <span className="text-xs font-mono text-[#9A9AA6]">{h.searchType}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
