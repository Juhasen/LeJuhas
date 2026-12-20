import { WHEEL_ORDER, pocketColor } from './math.ts';
import { POCKET_ANGLE } from './wheelGeometry.ts';

const OUTER_RADIUS = 94;
const POCKET_OUTER_RADIUS = 81;
const POCKET_INNER_RADIUS = 53;
const LABEL_RADIUS = 72;
const BALL_TRACK_RADIUS = 88;
const BALL_POCKET_RADIUS = 68;
const SPIN_EASING = 'cubic-bezier(0.15, 0.85, 0.25, 1)';

function point(angleDeg: number, r: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  return `${(r * Math.sin(rad)).toFixed(3)} ${(-r * Math.cos(rad)).toFixed(3)}`;
}

const WEDGES = WHEEL_ORDER.map((pocket, i) => {
  const start = (i - 0.5) * POCKET_ANGLE;
  const end = (i + 0.5) * POCKET_ANGLE;
  const path = [
    `M ${point(start, POCKET_INNER_RADIUS)}`,
    `L ${point(start, POCKET_OUTER_RADIUS)}`,
    `A ${POCKET_OUTER_RADIUS} ${POCKET_OUTER_RADIUS} 0 0 1 ${point(end, POCKET_OUTER_RADIUS)}`,
    `L ${point(end, POCKET_INNER_RADIUS)}`,
    `A ${POCKET_INNER_RADIUS} ${POCKET_INNER_RADIUS} 0 0 0 ${point(start, POCKET_INNER_RADIUS)}`,
    'Z',
  ].join(' ');
  return {
    pocket,
    color: pocketColor(pocket),
    path,
    angle: i * POCKET_ANGLE,
  };
});

export interface RouletteWheelProps {
  wheelRotation: number;
  ballRotation: number;
  isSpinning: boolean;
  /** Transition length in ms; null jumps immediately (reduced motion). */
  spinMs: number | null;
  winningNumber: number | null;
}

export function RouletteWheel({
  wheelRotation,
  ballRotation,
  isSpinning,
  spinMs,
  winningNumber,
}: RouletteWheelProps) {
  const ballRadius = isSpinning ? BALL_TRACK_RADIUS : BALL_POCKET_RADIUS;
  const transition =
    spinMs === null ? undefined : `transform ${spinMs}ms ${SPIN_EASING}`;
  const ballCyTransition =
    spinMs === null ? undefined : `cy ${spinMs}ms ${SPIN_EASING}`;

  return (
    <div className="roulette__wheel-frame">
      <svg
        className="roulette__wheel-svg"
        viewBox="-100 -100 200 200"
        aria-hidden="true"
      >
        <circle className="roulette__rim" r={OUTER_RADIUS} />
        <circle className="roulette__track" r={BALL_TRACK_RADIUS} />
        <g
          className="roulette__rotor"
          style={{
            transform: `rotate(${wheelRotation}deg)`,
            transition,
          }}
        >
          {WEDGES.map((wedge) => (
            <g key={wedge.pocket}>
              <path
                className={`roulette__pocket roulette__pocket--${wedge.color}`}
                d={wedge.path}
                data-pocket={wedge.pocket}
                data-winning={
                  winningNumber === wedge.pocket ? 'true' : undefined
                }
              />
              <text
                className="roulette__pocket-label"
                transform={`rotate(${wedge.angle}) translate(0 ${-LABEL_RADIUS})`}
              >
                {wedge.pocket}
              </text>
            </g>
          ))}
          <circle className="roulette__inner-ring" r={POCKET_INNER_RADIUS} />
          <circle className="roulette__hub" r="24" />
          <g className="roulette__turret">
            <line x1="-22" y1="0" x2="22" y2="0" />
            <line x1="0" y1="-22" x2="0" y2="22" />
            <circle r="7" />
          </g>
        </g>
        <g
          className="roulette__ball-orbit"
          style={{
            transform: `rotate(${ballRotation}deg)`,
            transition,
          }}
        >
          <circle
            className="roulette__ball"
            cx="0"
            cy={-ballRadius}
            r="4.2"
            style={{ transition: ballCyTransition }}
          />
        </g>
        <path className="roulette__pointer" d="M -5 -99 L 5 -99 L 0 -90 Z" />
      </svg>
    </div>
  );
}
