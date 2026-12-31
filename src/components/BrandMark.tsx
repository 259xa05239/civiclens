interface BrandMarkProps {
  className?: string;
  light?: boolean;
}

export function BrandMark({ className = 'h-7 w-7', light = false }: BrandMarkProps) {
  const outer = light ? '#FFFFFF' : '#0B1F3A';
  const accent = light ? '#2DD4BF' : '#0D9488';

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="32" height="32" rx="7" fill={outer} />
      <circle cx="18" cy="17" r="8.5" stroke="#FFFFFF" strokeWidth="2.2" strokeOpacity={light ? 0.9 : 1} />
      <path d="M18 11.5v11" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12.5 17h11" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="17" r="2.2" fill={accent} />
      <path d="M24.2 23.2L28 27" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
