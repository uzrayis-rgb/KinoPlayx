import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Film,
  Heart,
  Home,
  LayoutGrid,
  Loader2,
  Lock,
  Play,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { Advertisement, Category, Movie } from '../lib/types';
import { FilmplayxLogo } from './FilmplayxLogo';
import { MoviePoster } from './MoviePoster';
import { hapticImpact, openExternalLinkSafe } from '../lib/telegramWebApp';

export type MiniAppTab = 'home' | 'catalog' | 'favorites' | 'history';

interface MiniAppCatalogProps {
  movies: Movie[];
  categories: Category[];
  advertisements: Advertisement[];
  viewingHistory: Array<{ movieId: string; watchedAt: string }>;
  favoriteMovieIds: string[];
  userRatings: Record<string, { stars: number; updatedAt: string }>;
  loading: boolean;
  checkingWatchMovieId: string | null;
  onWatchMovie: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onRateMovie: (movie: Movie, stars: number) => void;
  onAdClick: (ad: Advertisement) => void;
}

function getDisplayRating(movie: Movie): string | null {
  if (typeof movie.editorialRating === 'number' && movie.editorialRating > 0) {
    return movie.editorialRating.toFixed(1);
  }
  if (movie.averageRating > 0 && movie.ratingCount > 0) {
    return movie.averageRating.toFixed(1);
  }
  return null;
}

export function MiniAppCatalog({
  movies,
  categories,
  advertisements,
  viewingHistory,
  favoriteMovieIds,
  userRatings,
  loading,
  checkingWatchMovieId,
  onWatchMovie,
  onToggleFavorite,
  onRateMovie,
  onAdClick,
}: MiniAppCatalogProps) {
  const [activeTab, setActiveTab] = useState<MiniAppTab>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [activeMovie, setActiveMovie] = useState<Movie | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!activeMovie) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMovie(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMovie]);

  const favSet = useMemo(() => new Set(favoriteMovieIds), [favoriteMovieIds]);

  const getGenreNames = (categoryIds: string[], limit?: number): string => {
    const ids = limit ? categoryIds.slice(0, limit) : categoryIds;
    return ids
      .map((id) => categories.find((c) => c.id === id)?.nameUz)
      .filter(Boolean)
      .join(' · ');
  };

  const featuredMovie = useMemo(() => {
    if (movies.length === 0) return null;
    const explicit = movies.find((m) => m.isFeatured && m.posterUrl);
    if (explicit) return explicit;
    const withPoster = movies.find((m) => Boolean(m.posterUrl));
    return withPoster || movies[0];
  }, [movies]);

  const newestMovies = useMemo(
    () =>
      [...movies]
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 10),
    [movies]
  );

  const popularMovies = useMemo(
    () =>
      [...movies]
        .sort(
          (a, b) =>
            b.viewsCount + b.telegramOpensCount * 2 - (a.viewsCount + a.telegramOpensCount * 2)
        )
        .slice(0, 10),
    [movies]
  );

  const recentlyWatchedMovies = useMemo(() => {
    if (!viewingHistory || viewingHistory.length === 0) return [];
    const seen = new Set<string>();
    const list: Movie[] = [];
    for (const item of viewingHistory) {
      if (seen.has(item.movieId)) continue;
      const m = movies.find((mv) => mv.id === item.movieId);
      if (m) {
        seen.add(item.movieId);
        list.push(m);
      }
    }
    return list;
  }, [viewingHistory, movies]);

  const favoriteMovies = useMemo(
    () => movies.filter((m) => favSet.has(m.id)),
    [movies, favSet]
  );

  const filteredMovies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return movies.filter((m) => {
      if (selectedCategoryId !== 'all' && !m.categoryIds.includes(selectedCategoryId)) {
        return false;
      }
      if (!q) return true;
      return (
        m.titleLowerUz.includes(q) ||
        m.titleLowerRu.includes(q) ||
        m.code.toLowerCase().includes(q) ||
        String(m.releaseYear).includes(q)
      );
    });
  }, [movies, searchQuery, selectedCategoryId]);

  const activePromo = useMemo(
    () => advertisements.find((a) => a.isEnabled && a.titleUz) || null,
    [advertisements]
  );

  const isFiltering = Boolean(searchQuery.trim()) || selectedCategoryId !== 'all';

  const openMovie = (movie: Movie) => {
    hapticImpact('light');
    setActiveMovie(movie);
  };

  const renderMovieCard = (movie: Movie, compact = false) => {
    const title = movie.titleUz || movie.titleRu;
    const genre = getGenreNames(movie.categoryIds, 1);
    const rating = getDisplayRating(movie);
    const isFav = favSet.has(movie.id);

    return (
      <article
        key={movie.id}
        className={`group flex flex-col cursor-pointer ${
          compact ? 'w-[142px] sm:w-[164px] shrink-0 snap-start' : 'w-full'
        }`}
        onClick={() => openMovie(movie)}
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#111115] border border-[#26262F] group-hover:border-[#C81E2B]/60 transition-colors">
          <MoviePoster
            src={movie.posterUrl}
            alt={title}
            code={movie.code}
            className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/80 via-transparent to-transparent" />
          <button
            type="button"
            aria-label={isFav ? 'Sevimlilardan olib tashlash' : 'Sevimlilarga qo‘shish'}
            onClick={(e) => {
              e.stopPropagation();
              hapticImpact('light');
              onToggleFavorite(movie);
            }}
            className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer ${
              isFav
                ? 'bg-[#C81E2B] text-white'
                : 'bg-[#08080A]/65 text-[#F5F5F7]/85 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="pt-2 space-y-0.5">
          <h3 className="text-[13px] font-semibold text-[#F5F5F7] line-clamp-1 leading-snug">
            {title}
          </h3>
          <p className="text-[11px] text-[#9A9AA6] tabular-nums truncate">
            <span>{movie.releaseYear}</span>
            {genre ? ` · ${genre}` : ''}
            {rating ? (
              <span className="text-[#D4A84F]"> · ★ {rating}</span>
            ) : null}
          </p>
        </div>
      </article>
    );
  };

  const renderSkeletonGrid = (count = 6) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="animate-pulse space-y-2">
          <div className="aspect-[3/4] rounded-xl bg-[#14141A]" />
          <div className="h-3.5 w-3/4 rounded bg-[#14141A]" />
          <div className="h-2.5 w-1/2 rounded bg-[#14141A]" />
        </div>
      ))}
    </div>
  );

  const renderSearchAndCategories = () => (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-[#9A9AA6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          ref={searchInputRef}
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Film nomi, yili yoki kodini qidiring..."
          className="w-full min-h-[46px] pl-10 pr-10 bg-[#111115] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm text-[#F5F5F7] placeholder:text-[#9A9AA6]/75 focus:outline-none transition-colors"
        />
        {searchQuery ? (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Tozalash"
            className="w-10 h-10 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {categories.length > 0 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => {
              hapticImpact('light');
              setSelectedCategoryId('all');
            }}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategoryId === 'all'
                ? 'bg-[#C81E2B] text-white'
                : 'bg-[#111115] text-[#9A9AA6] border border-[#26262F] hover:text-[#F5F5F7]'
            }`}
          >
            Barchasi
          </button>
          {categories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  hapticImpact('light');
                  setSelectedCategoryId(cat.id);
                }}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C81E2B] text-white'
                    : 'bg-[#111115] text-[#9A9AA6] border border-[#26262F] hover:text-[#F5F5F7]'
                }`}
              >
                {cat.nameUz}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col">
      {/* Compact 52px sticky header */}
      <header className="sticky top-0 z-30 h-[52px] bg-[#08080A]/94 backdrop-blur-md border-b border-[#26262F]">
        <div className="max-w-7xl h-full mx-auto px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="cursor-pointer shrink-0"
          >
            <FilmplayxLogo size="sm" />
          </button>
          <button
            type="button"
            aria-label="Qidirish"
            onClick={() => {
              hapticImpact('light');
              if (activeTab !== 'home' && activeTab !== 'catalog') {
                setActiveTab('catalog');
              }
              setTimeout(() => searchInputRef.current?.focus(), 80);
            }}
            className="w-10 h-10 flex items-center justify-center rounded-xl text-[#9A9AA6] hover:text-[#F5F5F7] hover:bg-[#14141A] transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 pt-4 pb-24 space-y-7">
        {activeTab === 'home' ? (
          <>
            {/* Cinematic Featured Hero */}
            {!loading && featuredMovie && !isFiltering ? (
              <section
                onClick={() => openMovie(featuredMovie)}
                className="relative overflow-hidden rounded-2xl border border-[#26262F] bg-[#111115] cursor-pointer group min-h-[220px] sm:min-h-[300px] flex items-end"
              >
                <div className="absolute inset-0">
                  <MoviePoster
                    src={featuredMovie.posterUrl}
                    alt={featuredMovie.titleUz}
                    code={featuredMovie.code}
                    className="w-full h-full object-cover opacity-55 group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08080A] via-[#08080A]/60 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#08080A]/90 via-[#08080A]/30 to-transparent" />
                </div>

                <div className="relative z-10 p-5 sm:p-7 max-w-xl">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E11D2E] font-semibold">
                    Tanlangan film
                  </p>
                  <h1 className="mt-1.5 font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
                    {featuredMovie.titleUz || featuredMovie.titleRu}
                  </h1>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#9A9AA6] tabular-nums">
                    {featuredMovie.releaseYear}
                    {getGenreNames(featuredMovie.categoryIds, 2)
                      ? ` · ${getGenreNames(featuredMovie.categoryIds, 2)}`
                      : ''}
                    {getDisplayRating(featuredMovie) ? (
                      <span className="text-[#D4A84F]"> · ★ {getDisplayRating(featuredMovie)}</span>
                    ) : null}
                  </p>
                  <div className="mt-4 flex items-center gap-3">
                    <button
                      type="button"
                      disabled={Boolean(checkingWatchMovieId)}
                      onClick={(e) => {
                        e.stopPropagation();
                        hapticImpact('medium');
                        onWatchMovie(featuredMovie);
                      }}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 bg-[#C81E2B] hover:bg-[#A81622] active:scale-[0.98] text-white text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-60"
                    >
                      {checkingWatchMovieId === featuredMovie.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" fill="currentColor" />
                      )}
                      <span>KINONI KO‘RISH</span>
                    </button>
                  </div>
                </div>
              </section>
            ) : null}

            {/* Active Promo Banner (optional, click-tracked) */}
            {activePromo && !isFiltering ? (
              <section className="rounded-xl border border-[#26262F] bg-[#111115] p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D4A84F]">
                    Reklama
                  </p>
                  <h2 className="mt-0.5 text-sm font-semibold text-[#F5F5F7] truncate">
                    {activePromo.titleUz}
                  </h2>
                  {activePromo.bodyUz ? (
                    <p className="mt-0.5 text-xs text-[#9A9AA6] line-clamp-1">
                      {activePromo.bodyUz}
                    </p>
                  ) : null}
                </div>
                {activePromo.targetUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact('light');
                      onAdClick(activePromo);
                      openExternalLinkSafe(activePromo.targetUrl!);
                    }}
                    className="min-h-[40px] px-4 shrink-0 inline-flex items-center gap-1.5 bg-[#1C1C24] hover:bg-[#262632] border border-[#32323E] text-xs font-semibold text-[#F5F5F7] rounded-xl cursor-pointer transition-colors"
                  >
                    <span>{activePromo.buttonLabelUz || 'Ochish'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </section>
            ) : null}

            {renderSearchAndCategories()}

            {loading ? (
              renderSkeletonGrid(6)
            ) : isFiltering ? (
              <section className="space-y-3">
                <h2 className="text-base font-bold text-[#F5F5F7]">
                  Natijalar ({filteredMovies.length})
                </h2>
                {filteredMovies.length === 0 ? (
                  <div className="rounded-2xl bg-[#111115] border border-[#26262F] py-14 px-6 text-center">
                    <Film className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
                    <p className="text-sm font-semibold text-[#F5F5F7]">Filmlar topilmadi</p>
                    <p className="mt-1 text-xs text-[#9A9AA6]">
                      Boshqa nom yoki kategoriya tanlab ko‘ring.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                    {filteredMovies.map((m) => renderMovieCard(m))}
                  </div>
                )}
              </section>
            ) : movies.length === 0 ? (
              <div className="rounded-2xl bg-[#111115] border border-[#26262F] py-16 px-6 text-center">
                <Film className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
                <p className="text-base font-semibold text-[#F5F5F7]">
                  Hozircha kinolar mavjud emas
                </p>
                <p className="mt-1 text-xs text-[#9A9AA6]">
                  Tez orada eng sara filmlar qo‘shiladi.
                </p>
              </div>
            ) : (
              <>
                {recentlyWatchedMovies.length > 0 ? (
                  <section className="space-y-3">
                    <h2 className="text-base font-bold text-[#F5F5F7]">
                      Oxirgi ko‘rilgan kinolar
                    </h2>
                    <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {recentlyWatchedMovies.slice(0, 10).map((m) => renderMovieCard(m, true))}
                    </div>
                  </section>
                ) : null}

                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#F5F5F7]">
                      Yangi qo‘shilgan kinolar
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('catalog')}
                      className="text-xs font-semibold text-[#E11D2E] cursor-pointer"
                    >
                      Barchasi
                    </button>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {newestMovies.map((m) => renderMovieCard(m, true))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-bold text-[#F5F5F7]">Mashhur kinolar</h2>
                  <div className="flex gap-3 overflow-x-auto pb-1 -mx-4 px-4 snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {popularMovies.map((m) => renderMovieCard(m, true))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h2 className="text-base font-bold text-[#F5F5F7]">
                    Barcha kinolar ({movies.length})
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                    {movies.map((m) => renderMovieCard(m))}
                  </div>
                </section>
              </>
            )}
          </>
        ) : activeTab === 'catalog' ? (
          <section className="space-y-5">
            <h1 className="font-display text-2xl font-bold tracking-tight">Katalog</h1>
            {renderSearchAndCategories()}
            {loading ? (
              renderSkeletonGrid(8)
            ) : filteredMovies.length === 0 ? (
              <div className="rounded-2xl bg-[#111115] border border-[#26262F] py-16 px-6 text-center">
                <Film className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#F5F5F7]">Filmlar topilmadi</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {filteredMovies.map((m) => renderMovieCard(m))}
              </div>
            )}
          </section>
        ) : activeTab === 'favorites' ? (
          <section className="space-y-4">
            <h1 className="font-display text-2xl font-bold tracking-tight">Sevimli kinolar</h1>
            {favoriteMovies.length === 0 ? (
              <div className="rounded-2xl bg-[#111115] border border-[#26262F] py-16 px-6 text-center">
                <Heart className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#F5F5F7]">
                  Sevimli kinolar ro‘yxati bo‘sh
                </p>
                <p className="mt-1 text-xs text-[#9A9AA6]">
                  Yoqqan filmlardagi yurakcha belgisini bosib saqlang.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {favoriteMovies.map((m) => renderMovieCard(m))}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-4">
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Oxirgi ko‘rilgan kinolar
            </h1>
            {recentlyWatchedMovies.length === 0 ? (
              <div className="rounded-2xl bg-[#111115] border border-[#26262F] py-16 px-6 text-center">
                <Clock className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#F5F5F7]">
                  Tomosha tarixi hozircha bo‘sh
                </p>
                <p className="mt-1 text-xs text-[#9A9AA6]">
                  Ko‘rgan filmlaringiz shu yerda saqlanadi.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {recentlyWatchedMovies.map((m) => renderMovieCard(m))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Compact 60px Bottom Navigation Bar */}
      <nav
        aria-label="Asosiy navigatsiya"
        className="fixed bottom-0 inset-x-0 z-30 h-[60px] bg-[#08080A]/96 backdrop-blur-md border-t border-[#26262F]"
      >
        <div className="max-w-lg h-full mx-auto grid grid-cols-4">
          {(
            [
              { id: 'home', label: 'Asosiy', Icon: Home },
              { id: 'catalog', label: 'Katalog', Icon: LayoutGrid },
              { id: 'favorites', label: 'Sevimli', Icon: Heart },
              { id: 'history', label: 'Tarix', Icon: Clock },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  hapticImpact('light');
                  setActiveTab(id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#E11D2E]' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" fill={active && id === 'favorites' ? 'currentColor' : 'none'} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Movie Detail Sheet — NO internal video player; opens exact Telegram post via server gate */}
      {activeMovie ? (() => {
        const title = activeMovie.titleUz || activeMovie.titleRu;
        const description = (activeMovie.descriptionUz || activeMovie.descriptionRu || '').trim();
        const genres = getGenreNames(activeMovie.categoryIds);
        const rating = getDisplayRating(activeMovie);
        const isFav = favSet.has(activeMovie.id);
        const userStars = userRatings[activeMovie.id]?.stars || 0;
        const isChecking = checkingWatchMovieId === activeMovie.id;
        const linkUnavailable = activeMovie.hasValidLink === false;

        return (
          <div
            className="fixed inset-0 z-50 bg-[#08080A]/96 backdrop-blur-md overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="max-w-3xl mx-auto px-4 py-4 pb-12">
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => setActiveMovie(null)}
                  className="inline-flex items-center gap-2 min-h-[44px] pr-4 text-sm text-[#9A9AA6] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Orqaga</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    hapticImpact('light');
                    onToggleFavorite(activeMovie);
                  }}
                  className={`min-h-[44px] px-4 rounded-xl inline-flex items-center gap-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    isFav
                      ? 'bg-[#C81E2B]/15 border-[#C81E2B] text-[#FCA5A5]'
                      : 'bg-[#111115] border-[#26262F] text-[#F5F5F7]'
                  }`}
                >
                  <Heart className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                  <span>{isFav ? 'Saqlangan' : 'Sevimli'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-5">
                  <div className="aspect-[3/4] w-full max-w-[280px] mx-auto sm:max-w-none overflow-hidden rounded-2xl bg-[#111115] border border-[#26262F]">
                    <MoviePoster src={activeMovie.posterUrl} alt={title} code={activeMovie.code} />
                  </div>
                </div>

                <div className="sm:col-span-7 flex flex-col">
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
                    {title}
                  </h2>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#9A9AA6] tabular-nums">
                    <span className="font-mono text-[#F5F5F7]">{activeMovie.releaseYear}</span>
                    {activeMovie.language ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeMovie.language}</span>
                      </>
                    ) : null}
                    {activeMovie.quality ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-[#E11D2E]">
                          {activeMovie.quality}
                        </span>
                      </>
                    ) : null}
                    {rating ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#D4A84F]">★ {rating}</span>
                      </>
                    ) : null}
                  </div>

                  {genres ? (
                    <p className="mt-2 text-xs sm:text-sm text-[#F5F5F7]/75">{genres}</p>
                  ) : null}

                  {description ? (
                    <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#F5F5F7]/85 whitespace-pre-line">
                      {description}
                    </p>
                  ) : null}

                  {/* Interactive 1-5 star rating */}
                  <div className="mt-5 pt-4 border-t border-[#26262F]">
                    <p className="text-xs text-[#9A9AA6] mb-2">
                      {userStars > 0 ? `Sizning bahoingiz: ${userStars}/5` : 'Filmga baho bering:'}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} yulduz`}
                          onClick={() => {
                            hapticImpact('light');
                            onRateMovie(activeMovie, star);
                          }}
                          className="w-10 h-10 rounded-lg bg-[#111115] border border-[#26262F] hover:border-[#D4A84F]/60 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= userStars ? 'text-[#D4A84F]' : 'text-[#52525E]'
                            }`}
                            fill={star <= userStars ? 'currentColor' : 'none'}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {activeMovie.isPrivateChannel ? (
                    <p className="mt-4 flex items-center gap-2 text-xs text-[#D4A84F]/90">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Bu film yopiq Telegram kanalda joylashgan.</span>
                    </p>
                  ) : null}

                  {linkUnavailable ? (
                    <p className="mt-4 text-xs text-[#FCA5A5]">
                      Ushbu film uchun Telegram post havolasi hali biriktirilmagan.
                    </p>
                  ) : null}

                  <button
                    type="button"
                    disabled={Boolean(checkingWatchMovieId) || linkUnavailable}
                    onClick={() => {
                      hapticImpact('medium');
                      onWatchMovie(activeMovie);
                    }}
                    className="mt-6 w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] active:scale-[0.99] text-white text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isChecking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Play className="w-4 h-4" fill="currentColor" />
                    )}
                    <span>
                      {isChecking ? 'Tekshirilmoqda...' : '🎬 KINONI KO‘RISH'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })() : null}
    </div>
  );
}
