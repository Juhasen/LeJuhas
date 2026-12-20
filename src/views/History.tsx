import { useState } from 'react';
import { GAMES } from '../games/registry.ts';
import { formatBalance, formatNet } from '../lib/formatBalance.ts';
import { filterEntries, summarize } from '../wallet/historyStats.ts';
import { useHistory } from '../wallet/historyStore.ts';
import { useWallet } from '../wallet/walletStore.ts';

const PAGE = 100;
const timeFormat = new Intl.DateTimeFormat('pl-PL', {
  dateStyle: 'short',
  timeStyle: 'medium',
});
const GAME_NAMES = new Map<string, string>(GAMES.map((g) => [g.slug, g.name]));

export function History() {
  const entries = useHistory((s) => s.entries);
  const currency = useWallet((s) => s.currency);
  const [gameSlug, setGameSlug] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [shown, setShown] = useState(PAGE);

  const filtered = filterEntries(entries, { gameSlug, from, to });
  const totals = summarize(filtered);
  const visible = filtered.slice().reverse().slice(0, shown);
  const hasFilter = gameSlug !== '' || from !== '' || to !== '';

  function change(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      setShown(PAGE);
    };
  }

  return (
    <>
      <h1>History</h1>
      <div className="history__filters">
        <label>
          Game
          <select
            value={gameSlug}
            onChange={(e) => change(setGameSlug)(e.target.value)}
          >
            <option value="">All games</option>
            {GAMES.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => change(setFrom)(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={to}
            onChange={(e) => change(setTo)(e.target.value)}
          />
        </label>
        {hasFilter && (
          <button
            type="button"
            className="history__button"
            onClick={() => {
              setGameSlug('');
              setFrom('');
              setTo('');
              setShown(PAGE);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      <dl className="history__totals">
        <div>
          <dt>Rounds played</dt>
          <dd>{totals.rounds}</dd>
        </div>
        <div>
          <dt>Total wagered</dt>
          <dd>{formatBalance(totals.wagered, currency)}</dd>
        </div>
        <div>
          <dt>Total won</dt>
          <dd>{formatBalance(totals.won, currency)}</dd>
        </div>
        <div>
          <dt>Net result</dt>
          <dd>{formatNet(totals.net, currency)}</dd>
        </div>
        <div>
          <dt>Biggest win</dt>
          <dd>{formatBalance(totals.biggestWin, currency)}</dd>
        </div>
      </dl>

      {entries.length === 0 ? (
        <p>No rounds yet. Play a game and it shows up here.</p>
      ) : filtered.length === 0 ? (
        <p>No rounds match these filters.</p>
      ) : (
        <>
          <table className="history__table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Game</th>
                <th scope="col">Bet</th>
                <th scope="col">Payout</th>
                <th scope="col">Net</th>
                <th scope="col">Summary</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((e) => (
                <tr key={e.id}>
                  <td data-label="Time">{timeFormat.format(e.timestamp)}</td>
                  <td data-label="Game">
                    {GAME_NAMES.get(e.gameSlug) ?? e.gameSlug}
                  </td>
                  <td data-label="Bet">{formatBalance(e.bet, currency)}</td>
                  <td data-label="Payout">
                    {formatBalance(e.payout, currency)}
                  </td>
                  <td data-label="Net">
                    {formatNet(e.payout - e.bet, currency)}
                  </td>
                  <td data-label="Summary">{e.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown < filtered.length && (
            <button
              type="button"
              className="history__button"
              onClick={() => setShown((n) => n + PAGE)}
            >
              Show more
            </button>
          )}
        </>
      )}
    </>
  );
}
