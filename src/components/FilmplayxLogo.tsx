interface FilmplayxLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function FilmplayxLogo({ size = 'md', className = '' }: FilmplayxLogoProps) {
  const iconClass =
    size === 'lg' ? 'w-9 h-9' : size === 'sm' ? 'w-6 h-6' : 'w-7 h-7';
  const textClass =
    size === 'lg'
      ? 'text-3xl sm:text-4xl'
      : size === 'sm'
      ? 'text-xl'
      : 'text-2xl';

  return (
    <span className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconClass} shrink-0`}
        aria-hidden="true"
      >
        <rect
          x="1.5"
          y="4.5"
          width="33"
          height="27"
          rx="6"
          fill="#111115"
          stroke="#C81E2B"
          strokeWidth="2"
        />
        {/* Film strip perforations left */}
        <rect x="4.5" y="8" width="2.8" height="3.2" rx="0.6" fill="#C81E2B" fillOpacity="0.8" />
        <rect x="4.5" y="16.4" width="2.8" height="3.2" rx="0.6" fill="#C81E2B" fillOpacity="0.8" />
        <rect x="4.5" y="24.8" width="2.8" height="3.2" rx="0.6" fill="#C81E2B" fillOpacity="0.8" />
        {/* Film strip perforations right */}
        <rect x="28.7" y="8" width="2.8" height="3.2" rx="0.6" fill="#C81E2B" fillOpacity="0.8" />
        <rect x="28.7" y="16.4" width="2.8" height="3.2" rx="0.6" fill="#C81E2B" fillOpacity="0.8" />
        <rect x="28.7" y="24.8" width="2.8" height="3.2" rx="0.6" fill="#C81E2B" fillOpacity="0.8" />
        {/* Play triangle */}
        <path
          d="M14 11.8L24.5 18L14 24.2V11.8Z"
          fill="#E11D2E"
        />
      </svg>
      <span className={`font-display font-bold tracking-[0.06em] leading-none inline-flex items-baseline ${textClass}`}>
        <span className="bg-gradient-to-b from-[#FFFFFF] via-[#D8DCE3] to-[#8F96A3] bg-clip-text text-transparent">
          FILMPLAY
        </span>
        <span className="text-[#E11D2E] drop-shadow-[0_0_8px_rgba(225,29,46,0.55)]">
          X
        </span>
      </span>
    </span>
  );
}
