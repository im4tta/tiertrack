export function TierTrackLogo({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        <linearGradient id="logoBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0c0c0e" />
          <stop offset="100%" stopColor="#1a1a1e" />
        </linearGradient>
        <linearGradient id="tierGradient" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      
      {/* Background */}
      <rect width="120" height="120" fill="url(#logoBg)" rx="24"/>
      
      {/* Tier 1 (Bottom) - Email Level */}
      <rect x="20" y="70" width="80" height="22" fill="#fbbf24" rx="6" opacity="0.3"/>
      
      {/* Tier 2 (Middle) - Service Level */}
      <rect x="30" y="46" width="60" height="22" fill="#fbbf24" rx="6" opacity="0.6"/>
      
      {/* Tier 3 (Top) - Project Level */}
      <rect x="40" y="22" width="40" height="22" fill="url(#tierGradient)" rx="6" filter="url(#glow)"/>
      
      {/* Alert indicator */}
      <circle cx="95" cy="28" r="9" fill="#ef4444"/>
      <circle cx="95" cy="28" r="5" fill="white"/>
      
      {/* Connection lines */}
      <path d="M60 44 V46" stroke="#fbbf24" strokeWidth="2" opacity="0.5"/>
      <path d="M60 68 V70" stroke="#fbbf24" strokeWidth="2" opacity="0.5"/>
    </svg>
  );
}

export function TierTrackLogoSmall({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="120" height="120" fill="#0c0c0e" rx="24"/>
      <rect x="20" y="68" width="80" height="24" fill="#fbbf24" rx="6" opacity="0.4"/>
      <rect x="30" y="44" width="60" height="24" fill="#fbbf24" rx="6" opacity="0.7"/>
      <rect x="40" y="20" width="40" height="24" fill="#fbbf24" rx="6"/>
    </svg>
  );
}
