import { Link, NavLink } from 'react-router';
import { useAudio } from '../audio/audioStore.ts';
import { formatBalance } from '../lib/formatBalance.ts';
import { useWallet } from '../wallet/walletStore.ts';

export function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const muted = useAudio((s) => s.muted);
  const toggleMute = useAudio((s) => s.toggleMute);

  return (
    <header className="top-bar">
      <Link to="/" className="top-bar__title">
        LeJuhas
      </Link>
      <div className="top-bar__actions">
        <NavLink to="/history" className="top-bar__link">
          History
        </NavLink>
        <output aria-label="Balance" className="top-bar__balance">
          {formatBalance(balance, currency)}
        </output>
        <button
          type="button"
          aria-label="Mute sound"
          aria-pressed={muted}
          title={muted ? 'Unmute sound' : 'Mute sound'}
          className="icon-button"
          onClick={toggleMute}
        >
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            {muted ? (
              <>
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </>
            ) : (
              <>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </>
            )}
          </svg>
        </button>
        <button
          type="button"
          aria-label="Settings"
          aria-haspopup="dialog"
          className="icon-button"
          onClick={onOpenSettings}
        >
          <svg
            aria-hidden="true"
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
