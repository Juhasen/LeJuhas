import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('../test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', () => ({
  Assets: {
    load: vi.fn(() => Promise.resolve()),
    get: vi.fn(() => ({})),
  },
  Container: class {},
  Graphics: class {},
  Sprite: class {},
  Texture: { EMPTY: {} },
}));

vi.mock('howler', () => {
  class MockHowl {
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();
  }
  return {
    Howl: MockHowl,
    Howler: {
      mute: vi.fn(),
      ctx: { resume: vi.fn(() => Promise.resolve()) },
    },
  };
});

import { routes } from '../router.tsx';

describe('PixiDemo route', () => {
  it('lazy-loads /games/_pixi-demo inside AppShell and mounts PixiStage', async () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ['/games/_pixi-demo'],
    });
    render(<RouterProvider router={router} />);

    expect(
      await screen.findByRole(
        'heading',
        { name: 'PixiJS Foundation Demo', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('region', { name: 'PixiJS foundation demo' }),
    ).toBeInTheDocument();
    expect(await screen.findByTestId('pixi-application')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Lobby' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      screen.getByRole('button', { name: 'Mute sound' }),
    ).toBeInTheDocument();
  }, 15_000);
});
