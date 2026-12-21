import { Application } from '@pixi/react';
import { Assets } from 'pixi.js';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import './pixi-stage.css';

export interface PixiAssetEntry {
  alias: string;
  src: string;
}

export interface PixiStageProps {
  ariaLabel: string;
  assets?: readonly PixiAssetEntry[];
  background?: string | number;
  backgroundAlpha?: number;
  antialias?: boolean;
  loadingLabel?: string;
  className?: string;
  children: ReactNode;
}

interface LoadState {
  key: string;
  attempt: number;
  status: 'loading' | 'ready' | 'error';
  progress: number;
  error: string | null;
}

export function PixiStage({
  ariaLabel,
  assets,
  background = '#0b1410',
  backgroundAlpha = 1,
  antialias = true,
  loadingLabel = 'Loading game assets…',
  className,
  children,
}: PixiStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);

  const assetKey = assets?.length
    ? assets.map((asset) => `${asset.alias}\0${asset.src}`).join('\n')
    : '';

  const [loadState, setLoadState] = useState<LoadState>({
    key: assetKey,
    attempt: 0,
    status: assetKey ? 'loading' : 'ready',
    progress: assetKey ? 0 : 1,
    error: null,
  });

  useEffect(() => {
    if (!assetKey) return;

    let cancelled = false;
    const entries = assetKey.split('\n').map((line) => {
      const [alias, src] = line.split('\0');
      return { alias, src };
    });

    Assets.load(entries, (progress) => {
      if (cancelled) return;
      setLoadState({
        key: assetKey,
        attempt,
        status: 'loading',
        progress,
        error: null,
      });
    })
      .then(() => {
        if (cancelled) return;
        setLoadState({
          key: assetKey,
          attempt,
          status: 'ready',
          progress: 1,
          error: null,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? `Failed to load game assets: ${err.message}`
            : 'Failed to load game assets.';
        setLoadState({
          key: assetKey,
          attempt,
          status: 'error',
          progress: 0,
          error: message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [assetKey, attempt]);

  const isCurrent = loadState.key === assetKey && loadState.attempt === attempt;
  const status = !assetKey ? 'ready' : isCurrent ? loadState.status : 'loading';
  const progress = isCurrent ? loadState.progress : 0;
  const error = isCurrent ? loadState.error : null;

  const isLoading = status === 'loading';
  const resolution = Math.min(
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    2,
  );

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      aria-busy={isLoading}
      className={className ? `pixi-stage ${className}` : 'pixi-stage'}
    >
      {isLoading && (
        <div className="pixi-stage__overlay" role="status" aria-live="polite">
          <p>{loadingLabel}</p>
          <p className="pixi-stage__progress">{Math.round(progress * 100)}%</p>
        </div>
      )}

      {status === 'error' && (
        <div className="pixi-stage__overlay" role="alert">
          <p className="pixi-stage__error">
            {error ?? 'Failed to load game assets.'}
          </p>
          <button
            type="button"
            className="pixi-stage__retry"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {status === 'ready' && (
        <Application
          resizeTo={containerRef}
          autoDensity={true}
          resolution={resolution}
          background={background}
          backgroundAlpha={backgroundAlpha}
          antialias={antialias}
        >
          {children}
        </Application>
      )}
    </div>
  );
}
