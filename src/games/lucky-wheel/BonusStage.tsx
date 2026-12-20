import { useEffect, useRef, useState } from 'react';
import {
  DROP_ZONE_ROWS,
  DROP_ZONE_SLOTS,
  type BonusOutcome,
  type CrateHuntOutcome,
  type DoubleOrSplitOutcome,
  type DropZoneOutcome,
} from './bonusRounds.ts';
import { segmentLabel } from './math.ts';

export const DOUBLE_OR_SPLIT_FLIP_MS = 2200;
export const DROP_ZONE_DROP_MS = 3500;
export const CRATE_REVEAL_MS = 2000;
export const CRATE_REVEAL_REDUCED_MS = 1000;

export interface BonusStageProps {
  outcome: BonusOutcome;
  topMultiplierApplied: number | null;
  isSpectator: boolean;
  isResult: boolean;
  reducedMotion: boolean;
  /** True while an active Crate Hunt player may still choose a crate. */
  cratePickActive: boolean;
  crateSecondsLeft: number;
  cratesRevealed: boolean;
  onPickCrate?: (index: number) => void;
  onCoinLanded?: (side: 'red' | 'blue', baseMultiplier: number) => void;
  onDropDouble?: (slotMultiplierAfter: number) => void;
}

function StackingReadout({
  baseMultiplier,
  topMultiplierApplied,
}: {
  baseMultiplier: number;
  topMultiplierApplied: number | null;
}) {
  if (topMultiplierApplied === null || topMultiplierApplied <= 1) {
    return (
      <p className="wheel__bonus-result">
        Bonus multiplier: <strong>×{baseMultiplier}</strong>
      </p>
    );
  }
  const total = baseMultiplier * topMultiplierApplied;
  return (
    <p className="wheel__bonus-result">
      Base ×{baseMultiplier} × Top Multiplier ×{topMultiplierApplied} ={' '}
      <strong>×{total}</strong>
    </p>
  );
}

function DoubleOrSplitView({
  outcome,
  topMultiplierApplied,
  isResult,
  reducedMotion,
  onCoinLanded,
}: {
  outcome: DoubleOrSplitOutcome;
  topMultiplierApplied: number | null;
  isResult: boolean;
  reducedMotion: boolean;
  onCoinLanded?: (side: 'red' | 'blue', baseMultiplier: number) => void;
}) {
  const [flipDone, setFlipDone] = useState(() => reducedMotion || isResult);
  const onCoinLandedRef = useRef(onCoinLanded);

  useEffect(() => {
    onCoinLandedRef.current = onCoinLanded;
  }, [onCoinLanded]);

  useEffect(() => {
    if (reducedMotion || isResult) return;
    const id = window.setTimeout(() => {
      setFlipDone(true);
      onCoinLandedRef.current?.(outcome.winningSide, outcome.baseMultiplier);
    }, DOUBLE_OR_SPLIT_FLIP_MS);
    return () => window.clearTimeout(id);
  }, [outcome, reducedMotion, isResult]);

  const revealed = reducedMotion || isResult || flipDone;
  const winnerLabel = outcome.winningSide === 'red' ? 'Red' : 'Blue';

  return (
    <div className="wheel__bonus-body wheel__coin-stage">
      {reducedMotion ? (
        <div
          className="wheel__coin-static"
          data-reduced-motion="true"
          data-winner={outcome.winningSide}
        >
          <div
            className={`wheel__coin-tile wheel__coin-tile--red ${
              outcome.winningSide === 'red' ? 'wheel__coin-tile--winner' : ''
            }`}
          >
            <span>Red ×{outcome.red}</span>
            {outcome.winningSide === 'red' && (
              <span className="wheel__coin-badge">Winner</span>
            )}
          </div>
          <div
            className={`wheel__coin-tile wheel__coin-tile--blue ${
              outcome.winningSide === 'blue' ? 'wheel__coin-tile--winner' : ''
            }`}
          >
            <span>Blue ×{outcome.blue}</span>
            {outcome.winningSide === 'blue' && (
              <span className="wheel__coin-badge">Winner</span>
            )}
          </div>
        </div>
      ) : (
        <div className="wheel__coin-perspective">
          <div
            className={`wheel__coin wheel__coin--land-${outcome.winningSide}`}
          >
            <div
              className={`wheel__coin-face wheel__coin-face--red ${
                revealed && outcome.winningSide === 'red'
                  ? 'wheel__coin-face--winner'
                  : ''
              }`}
            >
              <span className="wheel__coin-side">Red</span>
              <span className="wheel__coin-value">×{outcome.red}</span>
              {revealed && outcome.winningSide === 'red' && (
                <span className="wheel__coin-badge">Winner</span>
              )}
            </div>
            <div
              className={`wheel__coin-face wheel__coin-face--blue ${
                revealed && outcome.winningSide === 'blue'
                  ? 'wheel__coin-face--winner'
                  : ''
              }`}
            >
              <span className="wheel__coin-side">Blue</span>
              <span className="wheel__coin-value">×{outcome.blue}</span>
              {revealed && outcome.winningSide === 'blue' && (
                <span className="wheel__coin-badge">Winner</span>
              )}
            </div>
          </div>
        </div>
      )}
      <p className="wheel__bonus-caption">
        {revealed
          ? `${winnerLabel} wins (Red ×${outcome.red} / Blue ×${outcome.blue})`
          : 'Flipping coin...'}
      </p>
      {revealed && (
        <StackingReadout
          baseMultiplier={outcome.baseMultiplier}
          topMultiplierApplied={topMultiplierApplied}
        />
      )}
    </div>
  );
}

function CrateHuntView({
  outcome,
  topMultiplierApplied,
  isSpectator,
  reducedMotion,
  cratePickActive,
  crateSecondsLeft,
  cratesRevealed,
  onPickCrate,
}: {
  outcome: CrateHuntOutcome;
  topMultiplierApplied: number | null;
  isSpectator: boolean;
  reducedMotion: boolean;
  cratePickActive: boolean;
  crateSecondsLeft: number;
  cratesRevealed: boolean;
  onPickCrate?: (index: number) => void;
}) {
  const showPickTag = (index: number) =>
    cratesRevealed && index === outcome.pickedIndex;
  const pickTagText = outcome.autoPicked ? 'Auto-picked' : 'Your pick';

  return (
    <div
      className="wheel__bonus-body wheel__crates-stage"
      data-reduced-motion={reducedMotion ? 'true' : undefined}
    >
      <p className="wheel__bonus-caption">
        {cratesRevealed
          ? isSpectator
            ? `Crate #${outcome.pickedIndex + 1} auto-picked (×${outcome.baseMultiplier})`
            : `${pickTagText}: Crate #${outcome.pickedIndex + 1} (×${outcome.baseMultiplier})`
          : `Pick a crate: ${crateSecondsLeft} s`}
      </p>
      <div className="wheel__crates" role="group" aria-label="Crate Hunt grid">
        {outcome.crates.map((value, index) => {
          const isChosen = showPickTag(index);
          const label = cratesRevealed
            ? `Crate ${index + 1}: ×${value}`
            : `Crate ${index + 1}`;
          return (
            <button
              key={index}
              type="button"
              className={`wheel__crate ${
                cratesRevealed ? 'wheel__crate--revealed' : ''
              } ${isChosen ? 'wheel__crate--chosen' : ''}`}
              aria-label={label}
              disabled={!cratePickActive || cratesRevealed}
              onClick={() => onPickCrate?.(index)}
            >
              {cratesRevealed ? `×${value}` : '?'}
              {isChosen && (
                <span className="wheel__crate-tag">{pickTagText}</span>
              )}
            </button>
          );
        })}
      </div>
      {cratesRevealed && (
        <StackingReadout
          baseMultiplier={outcome.baseMultiplier}
          topMultiplierApplied={topMultiplierApplied}
        />
      )}
    </div>
  );
}

const BOARD_WIDTH = 520;
const BOARD_HEIGHT = 250;
const BOARD_PAD_X = 22;
const BOARD_TOP = 18;
const BOARD_BOTTOM = 202;
const SLOT_COUNT = DROP_ZONE_SLOTS.length;

function slotX(slotPos: number): number {
  const usable = BOARD_WIDTH - BOARD_PAD_X * 2;
  return BOARD_PAD_X + (slotPos / (SLOT_COUNT - 1)) * usable;
}

function pegCoords(row: number, col: number): { x: number; y: number } {
  const rowStep = (BOARD_BOTTOM - BOARD_TOP) / (DROP_ZONE_ROWS + 1);
  const center = (SLOT_COUNT - 1) / 2;
  const startPos = center - row / 2;
  return {
    x: slotX(startPos + col),
    y: BOARD_TOP + (row + 1) * rowStep,
  };
}

function pathPositions(directions: readonly (0 | 1)[]) {
  const rowStep = (BOARD_BOTTOM - BOARD_TOP) / (DROP_ZONE_ROWS + 1);
  const center = (SLOT_COUNT - 1) / 2;
  const points: { x: number; y: number }[] = [
    { x: slotX(center), y: BOARD_TOP - 4 },
  ];
  let rights = 0;
  for (let row = 0; row < directions.length; row++) {
    rights += directions[row];
    const rowPos = center - (row + 1) / 2 + rights;
    points.push({
      x: slotX(rowPos),
      y: BOARD_TOP + (row + 1) * rowStep,
    });
  }
  points.push({ x: slotX(rights), y: BOARD_BOTTOM + 6 });
  return points;
}

function formatDropSummary(outcome: DropZoneOutcome): string {
  return outcome.drops
    .map((d) => (d.landed === 'DOUBLE' ? 'DOUBLE' : `×${d.landed}`))
    .join(' → ');
}

function DropZoneView({
  outcome,
  topMultiplierApplied,
  isResult,
  reducedMotion,
  onDropDouble,
}: {
  outcome: DropZoneOutcome;
  topMultiplierApplied: number | null;
  isResult: boolean;
  reducedMotion: boolean;
  onDropDouble?: (slotMultiplierAfter: number) => void;
}) {
  const showFinal = reducedMotion || isResult;
  const [dropIndex, setDropIndex] = useState(() =>
    showFinal ? outcome.drops.length - 1 : 0,
  );
  const [stepIndex, setStepIndex] = useState(() =>
    showFinal ? DROP_ZONE_ROWS + 1 : 0,
  );
  const onDropDoubleRef = useRef(onDropDouble);

  useEffect(() => {
    onDropDoubleRef.current = onDropDouble;
  }, [onDropDouble]);

  useEffect(() => {
    if (showFinal) return;
    const stepMs = Math.max(
      80,
      Math.floor((DROP_ZONE_DROP_MS - 600) / (DROP_ZONE_ROWS + 1)),
    );
    let currentDrop = 0;
    let currentStep = 0;
    const id = window.setInterval(() => {
      currentStep += 1;
      if (currentStep <= DROP_ZONE_ROWS + 1) {
        setStepIndex(currentStep);
        return;
      }
      const drop = outcome.drops[currentDrop];
      if (drop?.landed === 'DOUBLE' && currentDrop + 1 < outcome.drops.length) {
        onDropDoubleRef.current?.(drop.slotMultiplierBefore * 2);
        currentDrop += 1;
        currentStep = 0;
        setDropIndex(currentDrop);
        setStepIndex(0);
      } else {
        window.clearInterval(id);
      }
    }, stepMs);
    return () => window.clearInterval(id);
  }, [outcome, showFinal]);

  const effectiveDropIndex = showFinal ? outcome.drops.length - 1 : dropIndex;
  const effectiveStepIndex = showFinal ? DROP_ZONE_ROWS + 1 : stepIndex;
  const activeDrop =
    outcome.drops[effectiveDropIndex] ??
    outcome.drops[outcome.drops.length - 1];
  const slotScale = activeDrop.slotMultiplierBefore;
  const ballPoints = pathPositions(activeDrop.directions);
  const ballPos =
    ballPoints[Math.min(effectiveStepIndex, ballPoints.length - 1)];
  const activeSlotIndex =
    showFinal || effectiveStepIndex >= DROP_ZONE_ROWS + 1
      ? activeDrop.slotIndex
      : -1;
  const revealed =
    showFinal ||
    (effectiveDropIndex === outcome.drops.length - 1 &&
      effectiveStepIndex >= DROP_ZONE_ROWS + 1);

  return (
    <div
      className="wheel__bonus-body wheel__dropzone-stage"
      data-reduced-motion={reducedMotion ? 'true' : undefined}
    >
      <p className="wheel__bonus-caption">
        {revealed && outcome.drops.length > 1
          ? `Drop path: ${formatDropSummary(outcome)}`
          : `Drop ${effectiveDropIndex + 1}`}
      </p>
      <svg
        className="wheel__plinko"
        viewBox={`0 0 ${BOARD_WIDTH} ${BOARD_HEIGHT}`}
        aria-hidden="true"
      >
        {Array.from({ length: DROP_ZONE_ROWS }, (_, row) =>
          Array.from({ length: row + 1 }, (__, col) => {
            const p = pegCoords(row, col);
            return (
              <circle
                key={`${row}-${col}`}
                className="wheel__plinko-peg"
                cx={p.x}
                cy={p.y}
                r="2.4"
              />
            );
          }),
        )}
        <circle
          className="wheel__plinko-ball"
          cx={ballPos.x}
          cy={ballPos.y}
          r="5"
        />
        {DROP_ZONE_SLOTS.map((slot, idx) => {
          const w = (BOARD_WIDTH - BOARD_PAD_X * 2) / (SLOT_COUNT - 1);
          const x = slotX(idx) - w / 2;
          const isDouble = slot === 'DOUBLE';
          const isHit = activeSlotIndex === idx;
          const label = isDouble ? 'DOUBLE' : `${slot * slotScale}`;
          return (
            <g key={idx}>
              <rect
                className={`wheel__plinko-slot ${
                  isDouble ? 'wheel__plinko-slot--double' : ''
                } ${isHit ? 'wheel__plinko-slot--hit' : ''}`}
                x={x + 1}
                y={BOARD_BOTTOM + 12}
                width={w - 2}
                height={24}
                rx="3"
              />
              <text
                className="wheel__plinko-slot-label"
                x={slotX(idx)}
                y={BOARD_BOTTOM + 24}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      {revealed && (
        <StackingReadout
          baseMultiplier={outcome.baseMultiplier}
          topMultiplierApplied={topMultiplierApplied}
        />
      )}
    </div>
  );
}

export function BonusStage({
  outcome,
  topMultiplierApplied,
  isSpectator,
  isResult,
  reducedMotion,
  cratePickActive,
  crateSecondsLeft,
  cratesRevealed,
  onPickCrate,
  onCoinLanded,
  onDropDouble,
}: BonusStageProps) {
  return (
    <section
      className={`wheel__bonus wheel__bonus--${outcome.kind}`}
      aria-label={`${segmentLabel(outcome.kind)} bonus round`}
    >
      <div className="wheel__bonus-header">
        <h2>{segmentLabel(outcome.kind)}</h2>
        {isSpectator && (
          <span className="wheel__bonus-spectator">Spectating</span>
        )}
      </div>

      {outcome.kind === 'doubleOrSplit' && (
        <DoubleOrSplitView
          outcome={outcome}
          topMultiplierApplied={topMultiplierApplied}
          isResult={isResult}
          reducedMotion={reducedMotion}
          onCoinLanded={onCoinLanded}
        />
      )}

      {outcome.kind === 'crateHunt' && (
        <CrateHuntView
          outcome={outcome}
          topMultiplierApplied={topMultiplierApplied}
          isSpectator={isSpectator}
          reducedMotion={reducedMotion}
          cratePickActive={cratePickActive}
          crateSecondsLeft={crateSecondsLeft}
          cratesRevealed={cratesRevealed}
          onPickCrate={onPickCrate}
        />
      )}

      {outcome.kind === 'dropZone' && (
        <DropZoneView
          outcome={outcome}
          topMultiplierApplied={topMultiplierApplied}
          isResult={isResult}
          reducedMotion={reducedMotion}
          onDropDouble={onDropDouble}
        />
      )}
    </section>
  );
}
