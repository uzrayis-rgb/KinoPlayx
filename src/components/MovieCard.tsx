import { Heart, Play, Star } from 'lucide-react';
import type { AppLanguage, Category, Movie } from '../lib/types';
import { MoviePoster } from './MoviePoster';

interface MovieCardProps {
  movie: Movie;
  lang: AppLanguage;
  categories: Category[];
  isFavorite: boolean;
  onOpen: (movie: Movie) => void;
  onWatch?: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  rank?: number;
}

export function MovieCard({
  movie,
  lang,
  categories,
  isFavorite,
  onOpen,
  onWatch,
  onToggleFavorite,
  rank,
}: MovieCardProps) {
  const title = lang === 'uz' ? movie.titleUz : movie.titleRu;
  const description = (lang === 'uz' ? movie.descriptionUz : movie.descriptionRu).trim();
  const firstCategory = categories.find((c) => c.id === movie.categoryIds[0]);
  const categoryName = firstCategory
    ? lang === 'uz'
      ? firstCategory.nameUz
      : firstCategory.nameRu
    : '';
  const watchLabel = lang === 'uz' ? 'Ko‘rish' : 'Смотреть';

  return (
    <article className="group flex flex-col rounded-xl bg-[#111115] border border-[#26262F] overflow-hidden transition-colors hover:border-[#D4A84F]/50">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0C0C10]">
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
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080A]/90 via-transparent to-[#08080A]/25 opacity-85 group-hover:opacity-95 transition-opacity" />
        </button>

        {rank !== undefined ? (
          <div className="absolute top-2.5 left-2.5 font-display text-3xl font-bold leading-none text-[#F5F5F7] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] tabular-nums pointer-events-none">
            {rank}
          </div>
        ) : movie.code ? (
          <span className="absolute top-2.5 left-2.5 font-mono text-[11px] font-medium text-[#F5F5F7]/90 bg-[#08080A]/75 backdrop-blur-sm px-2 py-0.5 rounded tabular-nums pointer-events-none">
            {movie.code}
          </span>
        ) : null}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(movie);
          }}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          className={`absolute top-2.5 right-2.5 w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm ${
            isFavorite
              ? 'bg-[#C81E2B] text-white'
              : 'bg-[#08080A]/70 text-[#F5F5F7] hover:bg-[#C81E2B]/90'
          }`}
        >
          <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>

        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-xs text-[#F5F5F7] pointer-events-none">
          <span className="flex items-center gap-1 font-mono tabular-nums">
            <Star className="w-3.5 h-3.5 text-[#D4A84F]" fill="#D4A84F" />
            {movie.ratingCount > 0 ? movie.averageRating.toFixed(1) : '—'}
          </span>
          {movie.isPremiumOnly ? (
            <span className="text-[11px] font-semibold tracking-wide text-[#D4A84F]">
              Premium
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex-1 flex flex-col p-3 gap-2">
        <button
          type="button"
          onClick={() => onOpen(movie)}
          className="text-left cursor-pointer focus:outline-none group/title"
        >
          <h3 className="text-sm sm:text-[15px] font-semibold text-[#F5F5F7] group-hover/title:text-[#D4A84F] transition-colors line-clamp-1">
            {title}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-[11px] sm:text-xs text-[#9A9AA6] truncate">
            <span className="font-mono tabular-nums text-[#D4A84F]/90">{movie.releaseYear}</span>
            {categoryName ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{categoryName}</span>
              </>
            ) : null}
          </div>
          {description ? (
            <p className="mt-1.5 text-xs text-[#9A9AA6] leading-snug line-clamp-2">
              {description}
            </p>
          ) : null}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onWatch) onWatch(movie);
            else onOpen(movie);
          }}
          className="mt-auto w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#C81E2B] hover:bg-[#A81622] text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 shrink-0" fill="currentColor" />
          <span>{watchLabel}</span>
        </button>
      </div>
    </article>
  );
}
