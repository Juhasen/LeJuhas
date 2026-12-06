import { Link } from 'react-router';
import { GAMES } from '../games/registry.ts';

export function Lobby() {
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
                aria-describedby={`game-desc-${game.slug}`}
              >
                <h2 id={`game-title-${game.slug}`}>{game.name}</h2>
                <p id={`game-desc-${game.slug}`}>{game.description}</p>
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
