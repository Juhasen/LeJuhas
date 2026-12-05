import { Outlet } from 'react-router';
import { TopBar } from './TopBar.tsx';

export function AppShell() {
  return (
    <>
      <TopBar />
      <main id="main">
        <Outlet />
      </main>
    </>
  );
}
