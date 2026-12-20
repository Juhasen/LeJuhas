import type { CSSProperties } from 'react';
import {
  SEGMENT_TYPES,
  TOP_MULTIPLIER_VALUES,
  WHEEL_SEGMENTS,
  topMultiplierLabel,
  type SegmentType,
  type TopMultiplier,
} from './math.ts';
import { SEGMENT_ANGLE } from './wheelGeometry.ts';

function wedgeShortLabel(type: SegmentType): string {
  switch (type) {
    case 'doubleOrSplit':
      return 'D/S';
    case 'crateHunt':
      return 'CH';
    case 'dropZone':
      return 'DZ';
    default:
      return type;
  }
}

const RADIUS = 96;
const LABEL_RADIUS = 80;
const SPIN_EASING = 'cubic-bezier(0.15, 0.85, 0.25, 1)';

function point(angleDeg: number, r: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  return `${(r * Math.sin(rad)).toFixed(3)} ${(-r * Math.cos(rad)).toFixed(3)}`;
}

const WEDGES = WHEEL_SEGMENTS.map((type, i) => ({
  type,
  path: `M 0 0 L ${point((i - 0.5) * SEGMENT_ANGLE, RADIUS)} A ${RADIUS} ${RADIUS} 0 0 1 ${point((i + 0.5) * SEGMENT_ANGLE, RADIUS)} Z`,
  angle: i * SEGMENT_ANGLE,
}));

export function Wheel({
  rotation,
  spinMs,
  winningIndex,
}: {
  rotation: number;
  /** Transition length; null jumps (reduced motion). */
  spinMs: number | null;
  winningIndex: number | null;
}) {
  return (
    <div className="wheel__frame">
      <svg
        className="wheel__svg"
        viewBox="-100 -100 200 200"
        aria-hidden="true"
      >
        <g
          className="wheel__rotor"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition:
              spinMs === null
                ? undefined
                : `transform ${spinMs}ms ${SPIN_EASING}`,
          }}
        >
          {WEDGES.map((wedge, i) => (
            <g key={i}>
              <path
                className={`wheel__seg wheel__seg--${wedge.type}`}
                d={wedge.path}
                data-index={i}
                data-winning={winningIndex === i ? 'true' : undefined}
              />
              <text
                className="wheel__label"
                transform={`rotate(${wedge.angle}) translate(0 ${-LABEL_RADIUS})`}
              >
                {wedgeShortLabel(wedge.type)}
              </text>
            </g>
          ))}
          <circle className="wheel__hub" r="18" />
        </g>
        <path className="wheel__pointer" d="M -7 -100 L 7 -100 L 0 -86 Z" />
      </svg>
    </div>
  );
}

const FILLER_COUNT = 12;

export function TopMultiplierReel({
  value,
  roundNumber,
  durationMs,
}: {
  value: TopMultiplier | null;
  roundNumber: number;
  /** Animation length; null jumps (reduced motion). */
  durationMs: number | null;
}) {
  if (value === null) {
    return (
      <div className="wheel__reel" aria-hidden="true">
        <div className="wheel__reel-strip">
          <span className="wheel__reel-item">Top Multiplier</span>
        </div>
      </div>
    );
  }
  const items = Array.from({ length: FILLER_COUNT }, (_, i) =>
    topMultiplierLabel({
      type: SEGMENT_TYPES[(i * 3 + roundNumber) % SEGMENT_TYPES.length],
      multiplier:
        TOP_MULTIPLIER_VALUES[
          (i * 2 + roundNumber) % TOP_MULTIPLIER_VALUES.length
        ].value,
    }),
  );
  items.push(topMultiplierLabel(value));
  const end = `translateY(${(-(items.length - 1) / items.length) * 100}%)`;
  return (
    <div className="wheel__reel" aria-hidden="true">
      <div
        key={roundNumber}
        className="wheel__reel-strip"
        data-animated={durationMs === null ? undefined : 'true'}
        style={
          {
            '--reel-end': end,
            transform: end,
            animationDuration:
              durationMs === null ? undefined : `${durationMs}ms`,
          } as CSSProperties
        }
      >
        {items.map((label, i) => (
          <span key={i} className="wheel__reel-item">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
