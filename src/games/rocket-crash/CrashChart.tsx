import { multiplierAt, timeForMultiplier } from './math.ts';

export type ChartPhase = 'idle' | 'flying' | 'crashed';

export interface CrashChartProps {
  phase: ChartPhase;
  elapsedMs: number;
  autoCashOut: number | null;
  cashedOutAt: number | null;
  crashPoint: number | null;
}

const VIEW_W = 640;
const VIEW_H = 280;
const PAD_LEFT = 54;
const PAD_RIGHT = 20;
const PAD_TOP = 20;
const PAD_BOTTOM = 32;
const PLOT_W = VIEW_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = VIEW_H - PAD_TOP - PAD_BOTTOM;

const MIN_X_MS = 6000;
const MIN_Y_MULT = 2;
const SAMPLES = 48;

function formatAxisMult(m: number): string {
  if (m >= 100) return `${Math.round(m)}×`;
  if (m >= 10) return `${m.toFixed(0)}×`;
  return `${m.toFixed(2)}×`;
}

function buildAriaLabel(
  phase: ChartPhase,
  cashedOutAt: number | null,
  crashPoint: number | null,
): string {
  if (phase === 'idle') {
    return 'Rocket flight chart ready at 1.00×';
  }
  if (phase === 'crashed' && crashPoint !== null) {
    const base = `Rocket flight chart crashed at ${crashPoint.toFixed(2)}×`;
    return cashedOutAt !== null
      ? `${base}, cashed out at ${cashedOutAt.toFixed(2)}×`
      : base;
  }
  if (cashedOutAt !== null) {
    return `Rocket flight chart flying, cashed out at ${cashedOutAt.toFixed(2)}×`;
  }
  return 'Rocket flight chart flying';
}

export function CrashChart({
  phase,
  elapsedMs,
  autoCashOut,
  cashedOutAt,
  crashPoint,
}: CrashChartProps) {
  const clampedElapsed = Math.max(0, elapsedMs);
  const currentMult = phase === 'idle' ? 1 : multiplierAt(clampedElapsed);

  const maxTime = Math.max(MIN_X_MS, clampedElapsed * 1.15);
  const maxMult = Math.max(MIN_Y_MULT, currentMult * 1.2);

  const toX = (t: number) => PAD_LEFT + (t / maxTime) * PLOT_W;
  const toY = (m: number) =>
    PAD_TOP + PLOT_H - ((m - 1) / (maxMult - 1)) * PLOT_H;

  const curvePoints: string[] = [];
  if (phase !== 'idle' && clampedElapsed > 0) {
    for (let i = 0; i <= SAMPLES; i++) {
      const t = (clampedElapsed * i) / SAMPLES;
      const m = multiplierAt(t);
      curvePoints.push(`${toX(t).toFixed(1)},${toY(m).toFixed(1)}`);
    }
  } else {
    curvePoints.push(`${toX(0).toFixed(1)},${toY(1).toFixed(1)}`);
  }

  const linePath = `M ${curvePoints.join(' L ')}`;
  const endX = toX(clampedElapsed);
  const endY = toY(currentMult);
  const baseY = toY(1);
  const areaPath =
    phase !== 'idle' && clampedElapsed > 0
      ? `${linePath} L ${endX.toFixed(1)},${baseY.toFixed(1)} L ${toX(0).toFixed(1)},${baseY.toFixed(1)} Z`
      : '';

  const yTicks = [1, 1 + (maxMult - 1) / 2, maxMult];
  const xTicks = [0, maxTime / 2, maxTime];

  const showAutoLine =
    autoCashOut !== null && autoCashOut > 1 && autoCashOut <= maxMult;
  const autoY = showAutoLine ? toY(autoCashOut) : 0;

  const showCashPin = cashedOutAt !== null && cashedOutAt > 1;
  const cashPinTime = showCashPin ? timeForMultiplier(cashedOutAt) : 0;
  const cashPinX = toX(cashPinTime);
  const cashPinY = toY(cashedOutAt ?? 1);

  const strokeColor = phase === 'crashed' ? 'var(--danger)' : 'var(--accent)';
  const gradId =
    phase === 'crashed'
      ? 'rocket-crash-grad-crashed'
      : 'rocket-crash-grad-flying';

  return (
    <svg
      className="rocket-crash__chart"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="img"
      aria-label={buildAriaLabel(phase, cashedOutAt, crashPoint)}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Horizontal gridlines and Y-axis labels */}
      {yTicks.map((tick, idx) => {
        const y = toY(tick);
        return (
          <g key={`y-${idx}`}>
            <line
              x1={PAD_LEFT}
              y1={y}
              x2={VIEW_W - PAD_RIGHT}
              y2={y}
              className="rocket-crash__gridline"
            />
            <text
              x={PAD_LEFT - 8}
              y={y + 4}
              textAnchor="end"
              className="rocket-crash__axis-label"
            >
              {formatAxisMult(tick)}
            </text>
          </g>
        );
      })}

      {/* X-axis labels */}
      {xTicks.map((tick, idx) => {
        const x = toX(tick);
        return (
          <text
            key={`x-${idx}`}
            x={x}
            y={VIEW_H - 8}
            textAnchor={idx === 0 ? 'start' : idx === 2 ? 'end' : 'middle'}
            className="rocket-crash__axis-label"
          >
            {`${Math.round(tick / 1000)}s`}
          </text>
        );
      })}

      {/* Auto cash-out target line */}
      {showAutoLine && (
        <g>
          <line
            x1={PAD_LEFT}
            y1={autoY}
            x2={VIEW_W - PAD_RIGHT}
            y2={autoY}
            className="rocket-crash__auto-line"
          />
          <text
            x={VIEW_W - PAD_RIGHT - 4}
            y={autoY - 5}
            textAnchor="end"
            className="rocket-crash__auto-label"
          >
            {`Auto ${autoCashOut.toFixed(2)}×`}
          </text>
        </g>
      )}

      {/* Filled area under curve */}
      {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

      {/* Curve stroke */}
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Cash-out pin marker */}
      {showCashPin && (
        <g>
          <circle
            cx={cashPinX}
            cy={cashPinY}
            r="6"
            className="rocket-crash__cashout-pin"
          />
          <circle
            cx={cashPinX}
            cy={cashPinY}
            r="2.5"
            className="rocket-crash__cashout-pin-core"
          />
        </g>
      )}

      {/* Rocket head marker */}
      <circle
        cx={endX}
        cy={endY}
        r={phase === 'crashed' ? 7 : 6}
        fill={strokeColor}
        className="rocket-crash__head"
      />
      {phase === 'flying' && (
        <circle
          cx={endX}
          cy={endY}
          r="11"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.4"
          strokeWidth="2"
        />
      )}
    </svg>
  );
}
