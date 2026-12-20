import { Link } from 'react-router';
import { GAMES } from '../games/registry.ts';
import { formatNet } from '../lib/formatBalance.ts';
import { statsByGame } from '../wallet/historyStats.ts';
import { useHistory } from '../wallet/historyStore.ts';
import { useWallet } from '../wallet/walletStore.ts';

export function Lobby() {
  const entries = useHistory((s) => s.entries);
  const currency = useWallet((s) => s.currency);
  const stats = statsByGame(entries);

  return (
    <>
      <h1>Lobby</h1>
      {GAMES.length === 0 ? (
        <p>No games available yet.</p>
      ) : (
        <ul className="game-grid">
          {GAMES.map((game) => (
            <li key={game.slug}>
              <Link
                to={`/games/${game.slug}`}
                className="game-card"
                aria-labelledby={`game-title-${game.slug}`}
                aria-describedby={`game-desc-${game.slug} game-stats-${game.slug}`}
              >
                <h2 id={`game-title-${game.slug}`}>{game.name}</h2>
                <p id={`game-desc-${game.slug}`}>{game.description}</p>
                <p id={`game-stats-${game.slug}`} className="game-card__stats">
                  {(() => {
                    const s = stats.get(game.slug);
                    return s
                      ? `${s.rounds} ${s.rounds === 1 ? 'round' : 'rounds'} · net ${formatNet(s.net, currency)}`
                      : 'No rounds yet';
                  })()}
                </p>
                <span className="game-card__cta" aria-hidden="true">
                  Play
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
