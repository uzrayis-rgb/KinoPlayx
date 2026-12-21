import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Film, Loader2, Play, Search, X } from 'lucide-react';
import type { AppLanguage, Category, Movie } from '../lib/types';
import { FilmplayxLogo } from './FilmplayxLogo';
import { MoviePoster } from './MoviePoster';
import { hapticImpact } from '../lib/telegramWebApp';

interface MiniAppCatalogProps {
  lang: AppLanguage;
  movies: Movie[];
  categories: Category[];
  loading: boolean;
  checkingWatchMovieId: string | null;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onChangeLang: (lang: AppLanguage) => void;
  onWatchMovie: (movie: Movie) => void;
}

export function MiniAppCatalog({
  lang,
  movies,
  categories,
  loading,
  checkingWatchMovieId,
  isAdmin = false,
  onOpenAdmin,
  onChangeLang,
  onWatchMovie,
}: MiniAppCatalogProps) {
  const isUz = lang === 'uz';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [activeMovie, setActiveMovie] = useState<Movie | null>(null);

  useEffect(() => {
    if (!activeMovie) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMovie(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMovie]);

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

  const getGenreNames = (categoryIds: string[]): string => {
    return categoryIds
      .map((id) => categories.find((c) => c.id === id))
      .filter((c): c is Category => Boolean(c))
      .map((c) => (isUz ? c.nameUz : c.nameRu))
      .join(' · ');
  };

  const watchLabel = isUz ? '🎬 TOMOSHA QILISH' : '🎬 СМОТРЕТЬ';

  return (
    <div className="min-h-screen bg-[#08080A] text-[#F5F5F7] flex flex-col">
      {/* Compact single-row header — FILMPLAYX logo + admin button (for verified admin only) + language toggle */}
      <header className="sticky top-0 z-30 h-14 bg-[#08080A]/92 backdrop-blur-md border-b border-[#26262F]">
        <div className="max-w-7xl h-full mx-auto px-4 flex items-center justify-between gap-3">
          <FilmplayxLogo size="sm" />
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && onOpenAdmin ? (
              <button
                type="button"
                onClick={() => {
                  hapticImpact('light');
                  onOpenAdmin();
                }}
                className="min-h-[36px] px-3 rounded-lg bg-[#18181F] border border-[#C81E2B]/60 hover:bg-[#C81E2B]/15 text-xs font-semibold text-[#F5F5F7] whitespace-nowrap cursor-pointer"
              >
                🔐 Admin panel
              </button>
            ) : null}
            <div className="inline-flex items-center border border-[#26262F] rounded-lg overflow-hidden text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => onChangeLang('uz')}
                className={`px-3 min-h-[36px] transition-colors cursor-pointer ${
                  isUz ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                UZ
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('ru')}
                className={`px-3 min-h-[36px] transition-colors cursor-pointer ${
                  !isUz ? 'bg-[#C81E2B] text-white' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                RU
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-5 pb-10 space-y-5">
        {/* Search bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-[#9A9AA6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              isUz
                ? 'Film nomi, yili yoki kodini qidiring...'
                : 'Поиск по названию, году или коду...'
            }
            className="w-full min-h-[48px] pl-10 pr-10 bg-[#111115] border border-[#26262F] focus:border-[#C81E2B] rounded-xl text-sm text-[#F5F5F7] placeholder:text-[#9A9AA6]/80 focus:outline-none transition-colors"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isUz ? 'Tozalash' : 'Очистить'}
              className="w-10 h-10 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#9A9AA6] hover:text-[#F5F5F7] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>

        {/* Scrollable category filter buttons */}
        {categories.length > 0 ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                hapticImpact('light');
                setSelectedCategoryId('all');
              }}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategoryId === 'all'
                  ? 'bg-[#C81E2B] text-white'
                  : 'bg-[#111115] text-[#9A9AA6] border border-[#26262F] hover:text-[#F5F5F7]'
              }`}
            >
              {isUz ? 'Barchasi' : 'Все'}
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
                  className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C81E2B] text-white'
                      : 'bg-[#111115] text-[#9A9AA6] border border-[#26262F] hover:text-[#F5F5F7]'
                  }`}
                >
                  {isUz ? cat.nameUz : cat.nameRu}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Movie Catalog Grid */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-[#111115] border border-[#26262F] overflow-hidden animate-pulse"
              >
                <div className="aspect-[3/4] bg-[#18181F]" />
                <div className="p-3 space-y-2">
                  <div className="h-4 bg-[#18181F] rounded w-3/4" />
                  <div className="h-3 bg-[#18181F] rounded w-1/2" />
                  <div className="h-10 bg-[#18181F] rounded-xl mt-3" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredMovies.length === 0 ? (
          <div className="rounded-2xl bg-[#111115] border border-[#26262F] py-16 px-6 text-center">
            <Film className="w-8 h-8 text-[#9A9AA6] mx-auto mb-3" />
            <h2 className="text-base font-semibold text-[#F5F5F7]">
              {isUz ? 'Filmlar topilmadi' : 'Фильмы не найдены'}
            </h2>
            <p className="mt-1.5 text-sm text-[#9A9AA6]">
              {isUz
                ? 'Boshqa so‘z yoki kategoriya tanlab ko‘ring.'
                : 'Попробуйте другой запрос или категорию.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {filteredMovies.map((movie) => {
              const title = (isUz ? movie.titleUz : movie.titleRu) || movie.titleUz || movie.titleRu;
              const desc = ((isUz ? movie.descriptionUz : movie.descriptionRu) || '').trim();
              const genre = getGenreNames(movie.categoryIds.slice(0, 1));
              const quality = (movie.quality || '').trim();
              const isChecking = checkingWatchMovieId === movie.id;

              return (
                <article
                  key={movie.id}
                  className="group flex flex-col rounded-2xl bg-[#111115] border border-[#26262F] overflow-hidden transition-colors hover:border-[#C81E2B]/50"
                >
                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact('light');
                      setActiveMovie(movie);
                    }}
                    className="relative aspect-[3/4] w-full overflow-hidden bg-[#0C0C10] text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B]"
                    aria-label={title}
                  >
                    <MoviePoster
                      src={movie.posterUrl}
                      alt={title}
                      code={movie.code}
                      className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/80 via-transparent to-transparent" />
                  </button>

                  <div className="flex-1 flex flex-col p-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        hapticImpact('light');
                        setActiveMovie(movie);
                      }}
                      className="text-left cursor-pointer focus:outline-none"
                    >
                      <h3 className="text-sm font-semibold text-[#F5F5F7] line-clamp-1">
                        {title}
                      </h3>
                      <div className="mt-1 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-[#9A9AA6] tabular-nums">
                        <span className="font-mono text-[#F5F5F7]/80">{movie.releaseYear}</span>
                        {genre ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[110px]">{genre}</span>
                          </>
                        ) : null}
                        {quality ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[#E11D2E] font-medium">{quality}</span>
                          </>
                        ) : null}
                      </div>
                      {desc ? (
                        <p className="mt-1.5 text-xs text-[#9A9AA6] leading-snug line-clamp-2">
                          {desc}
                        </p>
                      ) : null}
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(checkingWatchMovieId)}
                      onClick={() => {
                        hapticImpact('medium');
                        onWatchMovie(movie);
                      }}
                      className="mt-auto w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#C81E2B] hover:bg-[#A81622] active:scale-[0.98] text-white text-xs font-bold rounded-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {isChecking ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <Play className="w-3.5 h-3.5 shrink-0" fill="currentColor" />
                      )}
                      <span>{isChecking ? (isUz ? 'Tekshirilmoqda...' : 'Проверка...') : (isUz ? 'TOMOSHA QILISH' : 'СМОТРЕТЬ')}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Focused Movie Detail Sheet — poster, metadata, description, and Watch CTA only */}
      {activeMovie ? (() => {
        const title = (isUz ? activeMovie.titleUz : activeMovie.titleRu) || activeMovie.titleUz || activeMovie.titleRu;
        const description = ((isUz ? activeMovie.descriptionUz : activeMovie.descriptionRu) || '').trim();
        const genres = getGenreNames(activeMovie.categoryIds);
        const quality = (activeMovie.quality || '').trim();
        const isChecking = checkingWatchMovieId === activeMovie.id;

        return (
          <div
            className="fixed inset-0 z-50 bg-[#08080A]/94 backdrop-blur-md overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="max-w-3xl mx-auto px-4 py-5 pb-10">
              <button
                type="button"
                onClick={() => setActiveMovie(null)}
                className="inline-flex items-center gap-2 min-h-[44px] pr-4 text-sm text-[#9A9AA6] hover:text-[#F5F5F7] transition-colors mb-4 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isUz ? 'Orqaga' : 'Назад'}</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-5">
                  <div className="aspect-[3/4] w-full max-w-[300px] mx-auto sm:max-w-none overflow-hidden rounded-2xl bg-[#111115] border border-[#26262F]">
                    <MoviePoster src={activeMovie.posterUrl} alt={title} code={activeMovie.code} />
                  </div>
                </div>

                <div className="sm:col-span-7 flex flex-col">
                  <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
                    {title}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-[#9A9AA6] tabular-nums">
                    <span className="font-mono text-[#F5F5F7]">{activeMovie.releaseYear}</span>
                    {quality ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-[#E11D2E]">{quality}</span>
                      </>
                    ) : null}
                    {activeMovie.language ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeMovie.language}</span>
                      </>
                    ) : null}
                  </div>

                  {genres ? (
                    <p className="mt-2 text-xs sm:text-sm text-[#F5F5F7]/75">
                      {genres}
                    </p>
                  ) : null}

                  {description ? (
                    <p className="mt-5 text-sm sm:text-[15px] leading-relaxed text-[#F5F5F7]/85 whitespace-pre-line">
                      {description}
                    </p>
                  ) : null}

                  <button
                    type="button"
                    disabled={Boolean(checkingWatchMovieId)}
                    onClick={() => {
                      hapticImpact('medium');
                      onWatchMovie(activeMovie);
                    }}
                    className="mt-7 w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] active:scale-[0.99] text-white text-sm font-bold rounded-xl transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isChecking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : null}
                    <span>{isChecking ? (isUz ? 'Obuna tekshirilmoqda...' : 'Проверка подписки...') : watchLabel}</span>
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
