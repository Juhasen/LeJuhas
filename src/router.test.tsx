import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it, vi } from 'vitest';
import { formatBalance } from './lib/formatBalance.ts';
import { routes } from './router.tsx';

// PixiJS games mount a PixiStage and a Howler sound bank (ADR 0002).
// Keep Assets.load pending so PixiStage stays in its loading overlay and no
// pixi* intrinsics reach jsdom.
vi.mock('@pixi/react', async () => {
  const { createPixiReactMock } = await import('./test/mockPixi.tsx');
  return createPixiReactMock();
});

vi.mock('pixi.js', () => ({
  Assets: {
    load: vi.fn(() => new Promise(() => {})),
    get: vi.fn(() => ({})),
  },
  BlurFilter: class {},
  Container: class {},
  Graphics: class {},
  Sprite: class {},
  Text: class {},
  Texture: { EMPTY: {} },
}));

vi.mock('./games/slot-machine/SlotScene.tsx', () => ({
  SlotScene: () => null,
}));

vi.mock('howler', () => {
  class MockHowl {
    play = vi.fn();
    stop = vi.fn();
    unload = vi.fn();
    playing = vi.fn(() => false);
  }
  return {
    Howl: MockHowl,
    Howler: {
      mute: vi.fn(),
      ctx: { resume: vi.fn(() => Promise.resolve()) },
    },
  };
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

function expectTopBar() {
  expect(screen.getByRole('link', { name: 'LeJuhas' })).toHaveAttribute(
    'href',
    '/',
  );
  expect(screen.getByLabelText('Balance').textContent).toBe(
    formatBalance(1000, 'PLN'),
  );
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
}

describe('routes', () => {
  it('renders the Lobby with registered game cards and no Coming soon text at /', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Lobby' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Slot Machine' })).toHaveAttribute(
      'href',
      '/games/slot-machine',
    );
    expect(screen.getByRole('link', { name: 'Timber Rush' })).toHaveAttribute(
      'href',
      '/games/timber-rush',
    );
    expect(screen.getByRole('link', { name: 'Gold Vault' })).toHaveAttribute(
      'href',
      '/games/gold-vault',
    );
    expect(screen.getByRole('link', { name: 'Crown Cascade' })).toHaveAttribute(
      'href',
      '/games/crown-cascade',
    );
    expect(
      screen.getByRole('link', { name: 'Lucky Wheel Show' }),
    ).toHaveAttribute('href', '/games/lucky-wheel');
    expect(screen.getByRole('link', { name: /Blackjack/ })).toHaveAttribute(
      'href',
      '/games/blackjack',
    );
    expect(screen.getByRole('link', { name: /Mines/ })).toHaveAttribute(
      'href',
      '/games/mines',
    );
    expect(screen.getByRole('link', { name: /Rocket Crash/ })).toHaveAttribute(
      'href',
      '/games/rocket-crash',
    );
    expect(
      screen.getByRole('link', { name: 'European Roulette' }),
    ).toHaveAttribute('href', '/games/roulette');
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
    expectTopBar();
  });

  it('lazy-loads Timber Rush inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('link', { name: 'Timber Rush' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Timber Rush', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Timber Rush on direct navigation to /games/timber-rush', async () => {
    renderAt('/games/timber-rush');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Timber Rush', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Gold Vault inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('link', { name: 'Gold Vault' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Gold Vault', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Gold Vault on direct navigation to /games/gold-vault', async () => {
    renderAt('/games/gold-vault');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Gold Vault', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Slot Machine inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('link', { name: 'Slot Machine' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Slot Machine', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Slot Machine on direct navigation to /games/slot-machine', async () => {
    renderAt('/games/slot-machine');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Slot Machine', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Crown Cascade inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('link', { name: 'Crown Cascade' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Crown Cascade', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Crown Cascade on direct navigation to /games/crown-cascade', async () => {
    renderAt('/games/crown-cascade');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Crown Cascade', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Lucky Wheel Show on direct navigation to /games/lucky-wheel', async () => {
    renderAt('/games/lucky-wheel');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Lucky Wheel Show', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Blackjack on direct navigation to /games/blackjack', async () => {
    renderAt('/games/blackjack');
    expect(
      await screen.findByRole('heading', { name: 'Blackjack', level: 1 }),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Mines on direct navigation to /games/mines', async () => {
    renderAt('/games/mines');
    expect(
      await screen.findByRole('heading', { name: 'Mines', level: 1 }),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Rocket Crash on direct navigation to /games/rocket-crash', async () => {
    renderAt('/games/rocket-crash');
    expect(
      await screen.findByRole('heading', { name: 'Rocket Crash', level: 1 }),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads European Roulette inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(
      screen.getByRole('link', { name: 'European Roulette' }),
    );
    expect(
      await screen.findByRole(
        'heading',
        { name: 'European Roulette', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads European Roulette on direct navigation to /games/roulette', async () => {
    renderAt('/games/roulette');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'European Roulette', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('renders Not found for an unknown game slug, keeping the top bar', () => {
    renderAt('/games/unknown');
    expect(
      screen.getByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Lobby' })).toHaveAttribute(
      'href',
      '/',
    );
    expectTopBar();
  });

  it('renders Not found for an unknown path', () => {
    renderAt('/does-not-exist');
    expect(
      screen.getByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument();
  });

  it('navigates back to the Lobby from Not found', async () => {
    renderAt('/games/unknown');
    await userEvent.click(screen.getByRole('link', { name: 'Back to Lobby' }));
    expect(screen.getByRole('heading', { name: 'Lobby' })).toBeInTheDocument();
  });
});
