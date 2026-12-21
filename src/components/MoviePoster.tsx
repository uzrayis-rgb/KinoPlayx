import { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

interface MoviePosterProps {
  src?: string;
  alt: string;
  code?: string;
  className?: string;
}

export function MoviePoster({ src, alt, code, className = '' }: MoviePosterProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative w-full h-full bg-gradient-to-br from-[#1A1A23] via-[#111115] to-[#0C0C10] flex flex-col items-center justify-center p-4 text-center select-none ${className}`}
      >
        <Film className="w-8 h-8 text-[#D4A84F]/70 mb-2" strokeWidth={1.5} />
        <p className="font-display text-base tracking-wide text-[#F5F5F7]/90 line-clamp-2">
          {alt}
        </p>
        {code ? (
          <span className="mt-1.5 font-mono text-[11px] text-[#9A9AA6] tabular-nums">
            {code}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
