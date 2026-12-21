import type { ReactNode } from 'react';
import { vi } from 'vitest';

export interface MockApplicationProps {
  background?: string | number;
  backgroundAlpha?: number;
  resolution?: number;
  autoDensity?: boolean;
  antialias?: boolean;
  resizeTo?: unknown;
  children?: ReactNode;
}

export function createPixiReactMock() {
  const app = {
    renderer: { width: 800, height: 600 },
    screen: { width: 800, height: 600 },
    stage: {},
    ticker: { add: vi.fn(), remove: vi.fn() },
  };

  return {
    Application({
      background,
      resolution,
      autoDensity,
      children,
    }: MockApplicationProps) {
      return (
        <div
          data-testid="pixi-application"
          data-background={background !== undefined ? String(background) : ''}
          data-resolution={resolution !== undefined ? String(resolution) : ''}
          data-auto-density={
            autoDensity !== undefined ? String(autoDensity) : ''
          }
        >
          {children}
        </div>
      );
    },
    extend: vi.fn(),
    useTick: vi.fn(),
    useApplication: vi.fn(() => ({ app })),
  };
}

export interface DeferredAssetLoad {
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
  progress: (value: number) => void;
}

export function createAssetsMock() {
  const pending: DeferredAssetLoad[] = [];
  const load = vi.fn(
    (_urls: unknown, onProgress?: (progress: number) => void) =>
      new Promise<unknown>((resolve, reject) => {
        pending.push({
          resolve,
          reject,
          progress: (value: number) => onProgress?.(value),
        });
      }),
  );

  return {
    Assets: {
      load,
      get: vi.fn(() => undefined),
    },
    pending,
    reset() {
      pending.length = 0;
      load.mockClear();
    },
  };
}
