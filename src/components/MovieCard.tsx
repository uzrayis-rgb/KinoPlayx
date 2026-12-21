import { Heart, Star } from 'lucide-react';
import type { AppLanguage, Category, Movie } from '../lib/types';
import { formatDuration } from '../lib/types';
import { MoviePoster } from './MoviePoster';

interface MovieCardProps {
  movie: Movie;
  lang: AppLanguage;
  categories: Category[];
  isFavorite: boolean;
  onOpen: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  rank?: number;
}

export function MovieCard({
  movie,
  lang,
  categories,
  isFavorite,
  onOpen,
  onToggleFavorite,
  rank,
}: MovieCardProps) {
  const title = lang === 'uz' ? movie.titleUz : movie.titleRu;
  const firstCategory = categories.find((c) => c.id === movie.categoryIds[0]);
  const categoryName = firstCategory
    ? lang === 'uz'
      ? firstCategory.nameUz
      : firstCategory.nameRu
    : '';

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#111115] border border-[#26262F] transition-colors group-hover:border-[#D4A84F]/50">
        <button
          type="button"
          onClick={() => onOpen(movie)}
          className="w-full h-full block text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E2B]"
          aria-label={title}
        >
          <MoviePoster
            src={movie.posterUrl}
            alt={title}
            code={movie.code}
            className="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/90 via-transparent to-[#08080A]/30 opacity-80 group-hover:opacity-95 transition-opacity" />
        </button>

        {rank !== undefined ? (
          <div className="absolute top-3 left-3 font-display text-3xl font-bold leading-none text-[#F5F5F7] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] tabular-nums pointer-events-none">
            {rank}
          </div>
        ) : (
          <span className="absolute top-3 left-3 font-mono text-[11px] font-medium text-[#F5F5F7]/90 bg-[#08080A]/75 backdrop-blur-sm px-2 py-0.5 rounded tabular-nums pointer-events-none">
            {movie.code}
          </span>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(movie);
          }}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm ${
            isFavorite
              ? 'bg-[#C81E2B] text-white'
              : 'bg-[#08080A]/70 text-[#F5F5F7] hover:bg-[#C81E2B]/90'
          }`}
        >
          <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-[#F5F5F7] pointer-events-none">
          <span className="flex items-center gap-1 font-mono tabular-nums">
            <Star className="w-3.5 h-3.5 text-[#D4A84F]" fill="#D4A84F" />
            {movie.ratingCount > 0 ? movie.averageRating.toFixed(1) : '—'}
          </span>
          {movie.isPremiumOnly ? (
            <span className="text-[11px] font-semibold tracking-wide text-[#D4A84F]">
              Premium
            </span>
          ) : (
            <span className="font-mono text-[11px] text-[#F5F5F7]/80 tabular-nums">
              {movie.releaseYear}
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpen(movie)}
        className="mt-3 text-left cursor-pointer focus:outline-none group/title"
      >
        <h3 className="text-[15px] font-semibold text-[#F5F5F7] group-hover/title:text-[#D4A84F] transition-colors truncate">
          {title}
        </h3>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#9A9AA6] truncate">
          {categoryName ? <span>{categoryName}</span> : null}
          {categoryName ? <span aria-hidden="true">·</span> : null}
          <span className="tabular-nums">{formatDuration(movie.durationMinutes, lang)}</span>
          <span aria-hidden="true">·</span>
          <span>{movie.language}</span>
        </div>
      </button>
    </article>
  );
}
