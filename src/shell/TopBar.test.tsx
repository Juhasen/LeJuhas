import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { TopBar } from './TopBar.tsx';

function renderTopBar() {
  const router = createMemoryRouter(
    [{ path: '/', element: <TopBar onOpenSettings={() => {}} /> }],
    { initialEntries: ['/'] },
  );
  return render(<RouterProvider router={router} />);
}

describe('TopBar mute toggle', () => {
  it('renders muted by default with accessible toggle semantics', () => {
    renderTopBar();
    const button = screen.getByRole('button', { name: 'Mute sound' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAttribute('title', 'Unmute sound');
  });

  it('toggles aria-pressed and title on click and persists across remount', async () => {
    const user = userEvent.setup();
    const first = renderTopBar();

    const button = screen.getByRole('button', { name: 'Mute sound' });
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveAttribute('title', 'Mute sound');

    first.unmount();
    renderTopBar();
    const afterRemount = screen.getByRole('button', { name: 'Mute sound' });
    expect(afterRemount).toHaveAttribute('aria-pressed', 'false');
  });
});
