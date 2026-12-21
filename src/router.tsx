import type { RouteObject } from 'react-router';
import { GAMES } from './games/registry.ts';
import { AppShell } from './shell/AppShell.tsx';
import { GameLoadingFallback } from './shell/GameLoadingFallback.tsx';
import { History } from './views/History.tsx';
import { Lobby } from './views/Lobby.tsx';
import { NotFound } from './views/NotFound.tsx';

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppShell,
    children: [
      { index: true, Component: Lobby },
      ...GAMES.map((game) => ({
        path: `games/${game.slug}`,
        lazy: game.lazy,
        HydrateFallback: GameLoadingFallback,
      })),
      {
        path: 'games/_pixi-demo',
        lazy: async () => ({
          Component: (await import('./pixi/PixiDemo.tsx')).PixiDemo,
        }),
        HydrateFallback: GameLoadingFallback,
      },
      { path: 'history', Component: History },
      { path: 'games/:slug', Component: NotFound },
      { path: '*', Component: NotFound },
    ],
  },
];
