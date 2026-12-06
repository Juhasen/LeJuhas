import { useRef } from 'react';
import { Outlet } from 'react-router';
import { SettingsDialog } from './SettingsDialog.tsx';
import type { AppShellContext } from './shellContext.ts';
import { TopBar } from './TopBar.tsx';

export function AppShell() {
  const settingsDialogRef = useRef<HTMLDialogElement>(null);
  const openSettings = () => settingsDialogRef.current?.showModal();

  return (
    <>
      <TopBar onOpenSettings={openSettings} />
      <main id="main">
        <Outlet context={{ openSettings } satisfies AppShellContext} />
      </main>
      <SettingsDialog ref={settingsDialogRef} />
    </>
  );
}
