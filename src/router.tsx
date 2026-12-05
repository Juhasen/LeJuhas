import type { RouteObject } from 'react-router';
import { AppShell } from './shell/AppShell.tsx';
import { Lobby } from './views/Lobby.tsx';
import { NotFound } from './views/NotFound.tsx';

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppShell,
    children: [
      { index: true, Component: Lobby },
      // #4 replaces this with a game registry lookup that falls back to NotFound.
      { path: 'games/:slug', Component: NotFound },
      { path: '*', Component: NotFound },
    ],
  },
];
