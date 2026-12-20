import type { SymbolId } from './math.ts';

export function SymbolIcon({ id }: { id: SymbolId }) {
  switch (id) {
    case 'j':
    case 'q':
    case 'k':
    case 'a':
      return (
        <span
          className={`timber-symbol timber-symbol--card timber-symbol--${id}`}
          aria-hidden="true"
        >
          {id.toUpperCase()}
        </span>
      );

    case 'pine':
      return (
        <svg
          className="timber-symbol timber-symbol--svg"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <rect x="21" y="34" width="6" height="9" rx="1.5" fill="#8b5a2b" />
          <polygon points="24,6 11,22 37,22" fill="#2e7d47" />
          <polygon points="24,14 9,30 39,30" fill="#256a3b" />
          <polygon points="24,22 7,37 41,37" fill="#1e5631" />
          <polygon points="24,6 18,14 30,14" fill="#4aa667" opacity="0.65" />
        </svg>
      );

    case 'saw':
      return (
        <svg
          className="timber-symbol timber-symbol--svg"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r="15"
            fill="#9fb1bd"
            stroke="#dce6ed"
            strokeWidth="2.5"
            strokeDasharray="4 3"
          />
          <circle cx="24" cy="24" r="10" fill="#6d808c" />
          <circle
            cx="24"
            cy="24"
            r="4"
            fill="#2a1f17"
            stroke="#f0a830"
            strokeWidth="2"
          />
        </svg>
      );

    case 'axe':
      return (
        <svg
          className="timber-symbol timber-symbol--svg"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            d="M14 39 32 14"
            stroke="#c48a47"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M25 11c5 1 11 5 13 11-5 2-11 2-16-2l3-9Z"
            fill="#cfd9e0"
            stroke="#f2efe6"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M35 16c2 2 3 4 3 6-2 1-4 1-6 1"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'bear':
      return (
        <svg
          className="timber-symbol timber-symbol--svg"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <circle cx="14" cy="15" r="5.5" fill="#7c4a26" />
          <circle cx="34" cy="15" r="5.5" fill="#7c4a26" />
          <circle cx="14" cy="15" r="2.5" fill="#b87c4b" />
          <circle cx="34" cy="15" r="2.5" fill="#b87c4b" />
          <circle cx="24" cy="26" r="14" fill="#8f572e" />
          <ellipse cx="24" cy="30" rx="6.5" ry="5" fill="#d9b282" />
          <ellipse cx="24" cy="28" rx="3" ry="2.2" fill="#2a1f17" />
          <circle cx="18.5" cy="23" r="2" fill="#1b120c" />
          <circle cx="29.5" cy="23" r="2" fill="#1b120c" />
        </svg>
      );

    case 'wild':
      return (
        <svg
          className="timber-symbol timber-symbol--svg timber-symbol--wild"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="8"
            width="40"
            height="32"
            rx="7"
            fill="#3a2312"
            stroke="#f0a830"
            strokeWidth="2.5"
          />
          <polygon
            points="24,11 26.5,17 33,17.5 28,21.5 29.5,28 24,24.5 18.5,28 20,21.5 15,17.5 21.5,17"
            fill="#f0a830"
            opacity="0.28"
          />
          <text
            x="24"
            y="29"
            textAnchor="middle"
            fill="#ffd670"
            fontSize="12"
            fontWeight="800"
            letterSpacing="0.8"
          >
            WILD
          </text>
        </svg>
      );

    case 'scatter':
      return (
        <svg
          className="timber-symbol timber-symbol--svg timber-symbol--scatter"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r="17"
            fill="#234731"
            stroke="#e6b54a"
            strokeWidth="2.5"
          />
          <polygon
            points="24,10 28.2,18.6 37.6,19.9 30.8,26.5 32.4,35.8 24,31.4 15.6,35.8 17.2,26.5 10.4,19.9 19.8,18.6"
            fill="#f0a830"
            stroke="#fff3cc"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}
