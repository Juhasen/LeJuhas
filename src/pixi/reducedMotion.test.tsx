import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion, useReducedMotion } from './reducedMotion.ts';

function stubMatchMedia(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  const mql = {
    get matches() {
      return matches;
    },
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn(
      (_type: string, cb: (event: MediaQueryListEvent) => void) => {
        listeners.add(cb);
      },
    ),
    removeEventListener: vi.fn(
      (_type: string, cb: (event: MediaQueryListEvent) => void) => {
        listeners.delete(cb);
      },
    ),
  };

  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => mql),
  );

  return {
    mql,
    setMatches(next: boolean) {
      matches = next;
      const event = { matches: next } as MediaQueryListEvent;
      for (const listener of listeners) {
        listener(event);
      }
    },
  };
}

function Probe() {
  const reduced = useReducedMotion();
  return <output>{reduced ? 'reduced' : 'full'}</output>;
}

describe('reducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns false when matchMedia is absent', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(prefersReducedMotion()).toBe(false);
  });

  it('returns false when query does not match and true when it does', () => {
    stubMatchMedia(false);
    expect(prefersReducedMotion()).toBe(false);

    stubMatchMedia(true);
    expect(prefersReducedMotion()).toBe(true);
  });

  it('updates reactively on change events and cleans up on unmount', () => {
    const controller = stubMatchMedia(false);
    const { unmount } = render(<Probe />);
    expect(screen.getByRole('status')).toHaveTextContent('full');

    act(() => {
      controller.setMatches(true);
    });
    expect(screen.getByRole('status')).toHaveTextContent('reduced');

    unmount();
    expect(controller.mql.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
