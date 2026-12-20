import type { CascadeSymbolId } from './math.ts';

export function CrownSymbolIcon({
  symbol,
  className = 'cascade__icon',
}: {
  symbol: CascadeSymbolId;
  className?: string;
}) {
  switch (symbol) {
    case 'sapphire':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="16,3 26,16 16,29 6,16"
            fill="#3b82f6"
            stroke="#93c5fd"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <polygon points="16,8 21,16 16,24 11,16" fill="#60a5fa" />
        </svg>
      );
    case 'emerald':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="10,4 22,4 27,10 27,22 22,28 10,28 5,22 5,10"
            fill="#10b981"
            stroke="#6ee7b7"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <rect
            x="10"
            y="9"
            width="12"
            height="14"
            rx="2"
            fill="#34d399"
            fillOpacity="0.65"
          />
        </svg>
      );
    case 'ruby':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 28 5.5 17.5a6.5 6.5 0 0 1 9.2-9.2L16 9.6l1.3-1.3a6.5 6.5 0 0 1 9.2 9.2L16 28Z"
            fill="#e11d48"
            stroke="#fda4af"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M11 11.5a2.5 2.5 0 0 1 3.5 0"
            stroke="#ffe4e6"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'amethyst':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="16,4 28,25 4,25"
            fill="#9333ea"
            stroke="#d8b4fe"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <polygon points="16,11 22,22 10,22" fill="#c084fc" />
        </svg>
      );
    case 'goblet':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 5h16v6a8 8 0 0 1-16 0V5Z"
            fill="#ea580c"
            stroke="#fdba74"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M16 19v7M11 26h10"
            stroke="#fed7aa"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="16" cy="11" r="2.2" fill="#fef3c7" />
        </svg>
      );
    case 'ring':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="16"
            cy="18"
            r="8.5"
            stroke="#facc15"
            strokeWidth="3.2"
            fill="none"
          />
          <polygon
            points="16,4 21,9 16,13 11,9"
            fill="#38bdf8"
            stroke="#fef08a"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'scepter':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M7 25 21 11"
            stroke="#facc15"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle
            cx="22.5"
            cy="9.5"
            r="5"
            fill="#d946ef"
            stroke="#fde047"
            strokeWidth="1.75"
          />
          <path
            d="M22.5 2.5v2M29.5 9.5h-2M27.2 4.8l-1.4 1.4"
            stroke="#fef08a"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="7" cy="25" r="2.2" fill="#fde047" />
        </svg>
      );
    case 'crown':
      return (
        <svg
          className={className}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 23 6 10l6.5 5L16 7l3.5 8L26 10l2 13H4Z"
            fill="#eab308"
            stroke="#fef08a"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <rect x="5" y="24" width="22" height="3" rx="1.5" fill="#fde047" />
          <circle cx="16" cy="18.5" r="2" fill="#e11d48" />
          <circle cx="10" cy="19.5" r="1.4" fill="#38bdf8" />
          <circle cx="22" cy="19.5" r="1.4" fill="#38bdf8" />
        </svg>
      );
  }
}
