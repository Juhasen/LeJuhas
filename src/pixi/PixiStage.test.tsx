import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { createAssetsMock } from '../test/mockPixi.tsx';

const mockAssetsRef = vi.hoisted(() => ({
  current: null as ReturnType<typeof createAssetsMock> | null,
}));

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', async () => {
  const { createAssetsMock: make } = await import('../test/mockPixi.tsx');
  const mock = make();
  mockAssetsRef.current = mock;
  return {
    Assets: mock.Assets,
    Texture: { EMPTY: {} },
  };
});

import { PixiStage } from './PixiStage.tsx';

function getMockAssets() {
  if (!mockAssetsRef.current)
    throw new Error('getMockAssets() not initialized');
  return mockAssetsRef.current;
}

describe('PixiStage', () => {
  beforeEach(() => {
    getMockAssets().reset();
    vi.stubGlobal('devicePixelRatio', 3);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders a labeled region and mounts Application immediately when no assets are given', () => {
    render(
      <PixiStage ariaLabel="Demo stage">
        <span>scene</span>
      </PixiStage>,
    );

    const region = screen.getByRole('region', { name: 'Demo stage' });
    expect(region).toHaveAttribute('aria-busy', 'false');

    const app = screen.getByTestId('pixi-application');
    expect(app).toHaveAttribute('data-auto-density', 'true');
    expect(app).toHaveAttribute('data-resolution', '2');
    expect(app).toHaveAttribute('data-background', '#0b1410');
    expect(app).toHaveTextContent('scene');
    expect(getMockAssets().Assets.load).not.toHaveBeenCalled();
  });

  it('shows loading status with progress while Assets.load is pending, then mounts Application', async () => {
    render(
      <PixiStage
        ariaLabel="Asset stage"
        assets={[{ alias: 'chip', src: '/chip.svg' }]}
      >
        <span>loaded scene</span>
      </PixiStage>,
    );

    const region = screen.getByRole('region', { name: 'Asset stage' });
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toHaveTextContent(/Loading game assets/);
    expect(screen.queryByTestId('pixi-application')).not.toBeInTheDocument();

    act(() => {
      getMockAssets().pending[0].progress(0.5);
    });
    expect(screen.getByRole('status')).toHaveTextContent('50%');

    await act(async () => {
      getMockAssets().pending[0].resolve();
    });

    expect(region).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByTestId('pixi-application')).toHaveTextContent(
      'loaded scene',
    );
  });

  it('renders error alert and Retry button on load failure and recovers on retry', async () => {
    const user = userEvent.setup();
    render(
      <PixiStage
        ariaLabel="Retry stage"
        assets={[{ alias: 'chip', src: '/chip.svg' }]}
      >
        <span>recovered</span>
      </PixiStage>,
    );

    await act(async () => {
      getMockAssets().pending[0].reject(new Error('network error'));
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/Failed to load/i);
    const retry = screen.getByRole('button', { name: 'Retry' });
    await user.click(retry);

    expect(getMockAssets().Assets.load).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toBeInTheDocument();

    await act(async () => {
      getMockAssets().pending[1].resolve();
    });

    expect(screen.getByTestId('pixi-application')).toHaveTextContent(
      'recovered',
    );
  });

  it('does not re-trigger Assets.load when re-rendered with a new array containing identical entries', async () => {
    const { rerender } = render(
      <PixiStage
        ariaLabel="Stable stage"
        assets={[{ alias: 'chip', src: '/chip.svg' }]}
      >
        <span>v1</span>
      </PixiStage>,
    );

    await act(async () => {
      getMockAssets().pending[0].resolve();
    });
    expect(getMockAssets().Assets.load).toHaveBeenCalledTimes(1);

    rerender(
      <PixiStage
        ariaLabel="Stable stage"
        assets={[{ alias: 'chip', src: '/chip.svg' }]}
      >
        <span>v2</span>
      </PixiStage>,
    );

    expect(getMockAssets().Assets.load).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('pixi-application')).toHaveTextContent('v2');
  });

  it('ignores late asset resolution after unmount', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = render(
      <PixiStage
        ariaLabel="Unmount stage"
        assets={[{ alias: 'chip', src: '/chip.svg' }]}
      >
        <span>scene</span>
      </PixiStage>,
    );

    unmount();
    await act(async () => {
      getMockAssets().pending[0].resolve();
    });

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
