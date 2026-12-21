import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  Lock,
  Play,
  Share2,
  Star,
} from 'lucide-react';
import type { AppLanguage, Category, Movie, Rating } from '../lib/types';
import { formatDuration } from '../lib/types';
import type { Translations } from '../lib/i18n';
import { MoviePoster } from './MoviePoster';

interface MovieDetailModalProps {
  movie: Movie;
  t: Translations;
  lang: AppLanguage;
  categories: Category[];
  isFavorite: boolean;
  userRating: Rating | undefined;
  canAccessPremium: boolean;
  onClose: () => void;
  onToggleFavorite: (movie: Movie) => void;
  onRate: (movie: Movie, stars: number) => Promise<void>;
  onWatchTelegram: (movie: Movie) => void;
  onGoPremium: () => void;
  onShare: (movie: Movie) => void;
}

export function MovieDetailModal({
  movie,
  t,
  lang,
  categories,
  isFavorite,
  userRating,
  canAccessPremium,
  onClose,
  onToggleFavorite,
  onRate,
  onWatchTelegram,
  onGoPremium,
  onShare,
}: MovieDetailModalProps) {
  const [hoverStar, setHoverStar] = useState(0);
  const [ratingBusy, setRatingBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const title = lang === 'uz' ? movie.titleUz : movie.titleRu;
  const description = lang === 'uz' ? movie.descriptionUz : movie.descriptionRu;
  const locked = movie.isPremiumOnly && !canAccessPremium;
  const genreNames = movie.categoryIds
    .map((id) => categories.find((c) => c.id === id))
    .filter((c): c is Category => Boolean(c))
    .map((c) => (lang === 'uz' ? c.nameUz : c.nameRu));

  const handleStarClick = async (star: number) => {
    if (ratingBusy) return;
    setRatingBusy(true);
    try {
      await onRate(movie, star);
    } finally {
      setRatingBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#08080A]/92 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-sm text-[#9A9AA6] hover:text-[#F5F5F7] transition-colors mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.movie.back}</span>
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="md:col-span-4">
            <div className="aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#111115] border border-[#26262F]">
              <MoviePoster src={movie.posterUrl} alt={title} code={movie.code} />
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9A9AA6] font-mono tabular-nums">
              <span className="text-[#D4A84F] font-semibold">{movie.code}</span>
              <span aria-hidden="true">·</span>
              <span>{movie.releaseYear}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(movie.durationMinutes, lang)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{movie.language}</span>
              {movie.isPremiumOnly ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#D4A84F] font-sans font-semibold">Premium</span>
                </>
              ) : null}
            </div>

            <h1 className="mt-3 font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F5F5F7] leading-tight">
              {title}
            </h1>

            {genreNames.length > 0 ? (
              <p className="mt-3 text-sm text-[#D4A84F]/90">
                {genreNames.join(' · ')}
              </p>
            ) : null}

            <div className="mt-6 grid grid-cols-3 gap-4 py-4 border-y border-[#26262F]">
              <div>
                <div className="text-xs text-[#9A9AA6]">{t.movie.ratingLabel}</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-lg text-[#F5F5F7] tabular-nums">
                  <Star className="w-4 h-4 text-[#D4A84F]" fill="#D4A84F" />
                  <span>{movie.ratingCount > 0 ? movie.averageRating.toFixed(1) : '0.0'}</span>
                  <span className="text-xs text-[#9A9AA6]">({movie.ratingCount})</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A9AA6]">{t.movie.viewsLabel}</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-lg text-[#F5F5F7] tabular-nums">
                  <Eye className="w-4 h-4 text-[#9A9AA6]" />
                  <span>{movie.viewsCount}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#9A9AA6]">{t.movie.opensLabel}</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-lg text-[#F5F5F7] tabular-nums">
                  <ExternalLink className="w-4 h-4 text-[#9A9AA6]" />
                  <span>{movie.telegramOpensCount}</span>
                </div>
              </div>
            </div>

            <p className="mt-6 text-[15px] leading-relaxed text-[#F5F5F7]/85 max-w-[68ch] whitespace-pre-line">
              {description}
            </p>

            {/* Primary CTA + Actions */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {locked ? (
                <button
                  type="button"
                  onClick={onGoPremium}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#D4A84F] hover:bg-[#c19740] text-[#08080A] text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-4 h-4" />
                  <span>{t.movie.goToPremium}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onWatchTelegram(movie)}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#C81E2B] hover:bg-[#A81622] text-white text-sm font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4" fill="currentColor" />
                  <span>{t.movie.watchMovie}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFavorite(movie)}
                className={`inline-flex items-center gap-2 px-4 py-3.5 rounded-lg border text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isFavorite
                    ? 'border-[#C81E2B] bg-[#C81E2B]/15 text-[#F5F5F7]'
                    : 'border-[#26262F] bg-[#111115] text-[#F5F5F7] hover:border-[#D4A84F]/60'
                }`}
              >
                <Heart className="w-4 h-4" fill={isFavorite ? '#C81E2B' : 'none'} />
                <span>{isFavorite ? t.movie.removeFromFavorites : t.movie.addToFavorites}</span>
              </button>

              <button
                type="button"
                onClick={() => onShare(movie)}
                className="inline-flex items-center gap-2 px-4 py-3.5 rounded-lg border border-[#26262F] bg-[#111115] text-[#F5F5F7] hover:border-[#D4A84F]/60 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>{t.movie.shareMovie}</span>
              </button>
            </div>

            {locked ? (
              <p className="mt-3 text-xs text-[#D4A84F]">{t.movie.premiumRequired}</p>
            ) : (
              <p className="mt-3 text-xs text-[#9A9AA6] font-mono break-all">
                {t.movie.telegramSource}: {movie.telegramPostUrl}
              </p>
            )}

            {/* Rating control */}
            <div className="mt-8 pt-6 border-t border-[#26262F]">
              <div className="text-sm font-semibold text-[#F5F5F7] mb-3">
                {t.movie.rateMovie}
                {userRating ? (
                  <span className="ml-2 text-xs font-normal text-[#9A9AA6]">
                    ({t.movie.yourRating}: {userRating.stars}/5)
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = (hoverStar || userRating?.stars || 0) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      disabled={ratingBusy}
                      onMouseEnter={() => setHoverStar(star)}
                      onMouseLeave={() => setHoverStar(0)}
                      onClick={() => void handleStarClick(star)}
                      aria-label={`Rate ${star} of 5`}
                      className="w-10 h-10 rounded-lg border border-[#26262F] bg-[#111115] flex items-center justify-center hover:border-[#D4A84F] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Star
                        className={`w-5 h-5 ${active ? 'text-[#D4A84F]' : 'text-[#9A9AA6]/50'}`}
                        fill={active ? '#D4A84F' : 'none'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
