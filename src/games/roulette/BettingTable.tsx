import {
  BET_SPOT_BY_ID,
  pocketColor,
  type Bets,
  type BetSpot,
} from './math.ts';

const COL_WIDTH = 70;
const ROW_HEIGHT = 60;
const GRID_ROWS = [
  [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36],
  [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35],
  [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34],
] as const;

const EVEN_MONEY_IDS = ['low', 'even', 'red', 'black', 'odd', 'high'] as const;
const DOZEN_IDS = ['dozen-1', 'dozen-2', 'dozen-3'] as const;
const COLUMN_IDS = ['column-3', 'column-2', 'column-1'] as const;

function spotAriaLabel(spot: BetSpot, stake: number): string {
  return stake > 0 ? `${spot.label}, ${stake} staked` : spot.label;
}

function getSpot(id: string): BetSpot {
  const spot = BET_SPOT_BY_ID.get(id);
  if (!spot) throw new Error(`Missing bet spot: ${id}`);
  return spot;
}

export interface BettingTableProps {
  bets: Bets;
  winningSpotIds: ReadonlySet<string>;
  disabled: boolean;
  onPlace: (spotId: string) => void;
}

interface OverlaySpot {
  readonly spot: BetSpot;
  readonly left: number;
  readonly top: number;
  readonly layer: 'split' | 'corner' | 'street' | 'sixline';
}

function buildOverlays(): readonly OverlaySpot[] {
  const overlays: OverlaySpot[] = [];

  for (let col = 0; col < 12; col++) {
    const base = col * 3 + 1;
    const centerX = col * COL_WIDTH + COL_WIDTH / 2;

    // Vertical splits within the column: base/base+1 (y=120), base+1/base+2 (y=60)
    overlays.push(
      {
        spot: getSpot(`split-${base}-${base + 1}`),
        left: centerX,
        top: ROW_HEIGHT * 2,
        layer: 'split',
      },
      {
        spot: getSpot(`split-${base + 1}-${base + 2}`),
        left: centerX,
        top: ROW_HEIGHT,
        layer: 'split',
      },
    );

    // Street on bottom edge of column
    overlays.push({
      spot: getSpot(`street-${base}-${base + 2}`),
      left: centerX,
      top: ROW_HEIGHT * 3,
      layer: 'street',
    });

    if (col < 11) {
      const rightEdgeX = (col + 1) * COL_WIDTH;

      // Horizontal splits across adjacent columns
      for (let row = 0; row < 3; row++) {
        const num = GRID_ROWS[row][col];
        overlays.push({
          spot: getSpot(`split-${num}-${num + 3}`),
          left: rightEdgeX,
          top: row * ROW_HEIGHT + ROW_HEIGHT / 2,
          layer: 'split',
        });
      }

      // Corners at 4-way intersections
      overlays.push(
        {
          spot: getSpot(
            `corner-${base + 1}-${base + 2}-${base + 4}-${base + 5}`,
          ),
          left: rightEdgeX,
          top: ROW_HEIGHT,
          layer: 'corner',
        },
        {
          spot: getSpot(`corner-${base}-${base + 1}-${base + 3}-${base + 4}`),
          left: rightEdgeX,
          top: ROW_HEIGHT * 2,
          layer: 'corner',
        },
      );

      // Six line at bottom intersection between adjacent columns
      overlays.push({
        spot: getSpot(`sixline-${base}-${base + 5}`),
        left: rightEdgeX,
        top: ROW_HEIGHT * 3,
        layer: 'sixline',
      });
    }
  }

  return overlays;
}

const OVERLAY_SPOTS = buildOverlays();

export function BettingTable({
  bets,
  winningSpotIds,
  disabled,
  onPlace,
}: BettingTableProps) {
  const zeroSpot = getSpot('straight-0');
  const zeroStake = bets[zeroSpot.id] ?? 0;

  return (
    <div
      className="roulette__table-scroll"
      role="region"
      aria-label="Roulette betting table"
    >
      <div className="roulette__table">
        {/* Zero column */}
        <button
          type="button"
          className="roulette__cell roulette__cell--green roulette__zero"
          aria-label={spotAriaLabel(zeroSpot, zeroStake)}
          data-winning={winningSpotIds.has(zeroSpot.id) ? 'true' : undefined}
          disabled={disabled}
          onClick={() => onPlace(zeroSpot.id)}
        >
          <span>0</span>
          {zeroStake > 0 && (
            <span className="roulette__chip-badge" aria-hidden="true">
              {zeroStake}
            </span>
          )}
        </button>

        {/* Main 3x12 number grid + overlay hit targets */}
        <div className="roulette__grid-wrap">
          <div className="roulette__grid">
            {GRID_ROWS.flat().map((num) => {
              const spot = getSpot(`straight-${num}`);
              const stake = bets[spot.id] ?? 0;
              const color = pocketColor(num);
              return (
                <button
                  key={spot.id}
                  type="button"
                  className={`roulette__cell roulette__cell--${color}`}
                  aria-label={spotAriaLabel(spot, stake)}
                  data-winning={
                    winningSpotIds.has(spot.id) ? 'true' : undefined
                  }
                  disabled={disabled}
                  onClick={() => onPlace(spot.id)}
                >
                  <span>{num}</span>
                  {stake > 0 && (
                    <span className="roulette__chip-badge" aria-hidden="true">
                      {stake}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {OVERLAY_SPOTS.map(({ spot, left, top, layer }) => {
            const stake = bets[spot.id] ?? 0;
            return (
              <button
                key={spot.id}
                type="button"
                className={`roulette__overlay roulette__overlay--${layer}${stake > 0 ? ' roulette__overlay--staked' : ''}`}
                style={{ left: `${left}px`, top: `${top}px` }}
                aria-label={spotAriaLabel(spot, stake)}
                data-winning={winningSpotIds.has(spot.id) ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onPlace(spot.id)}
              >
                {stake > 0 && (
                  <span className="roulette__overlay-badge" aria-hidden="true">
                    {stake}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Column bets (right side) */}
        <div className="roulette__columns">
          {COLUMN_IDS.map((id) => {
            const spot = getSpot(id);
            const stake = bets[spot.id] ?? 0;
            return (
              <button
                key={spot.id}
                type="button"
                className="roulette__cell roulette__cell--outside"
                aria-label={spotAriaLabel(spot, stake)}
                data-winning={winningSpotIds.has(spot.id) ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onPlace(spot.id)}
              >
                <span aria-hidden="true">2:1</span>
                {stake > 0 && (
                  <span className="roulette__chip-badge" aria-hidden="true">
                    {stake}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Dozens row */}
        <div className="roulette__dozens">
          {DOZEN_IDS.map((id) => {
            const spot = getSpot(id);
            const stake = bets[spot.id] ?? 0;
            return (
              <button
                key={spot.id}
                type="button"
                className="roulette__cell roulette__cell--outside"
                aria-label={spotAriaLabel(spot, stake)}
                data-winning={winningSpotIds.has(spot.id) ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onPlace(spot.id)}
              >
                <span>{spot.label}</span>
                {stake > 0 && (
                  <span className="roulette__chip-badge" aria-hidden="true">
                    {stake}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Even-money row */}
        <div className="roulette__even">
          {EVEN_MONEY_IDS.map((id) => {
            const spot = getSpot(id);
            const stake = bets[spot.id] ?? 0;
            const colorClass =
              id === 'red'
                ? ' roulette__cell--red'
                : id === 'black'
                  ? ' roulette__cell--black'
                  : ' roulette__cell--outside';
            return (
              <button
                key={spot.id}
                type="button"
                className={`roulette__cell${colorClass}`}
                aria-label={spotAriaLabel(spot, stake)}
                data-winning={winningSpotIds.has(spot.id) ? 'true' : undefined}
                disabled={disabled}
                onClick={() => onPlace(spot.id)}
              >
                <span>{spot.label}</span>
                {stake > 0 && (
                  <span className="roulette__chip-badge" aria-hidden="true">
                    {stake}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
