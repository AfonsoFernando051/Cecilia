import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { RequireSession } from './require-session';

describe('RequireSession', () => {
  it('renders the content for signed-in users', async () => {
    await renderApp(<RequireSession>protegido</RequireSession>);

    expect(await screen.findByText('protegido')).toBeTruthy();
  });

  it('redirects anonymous visitors', async () => {
    await renderApp(<RequireSession>protegido</RequireSession>, { userId: null });

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    expect(screen.queryByText('protegido')).toBeNull();
  });
});

describe('RequireSession in real mode', () => {
  it('sends a signed-in account home, since this area is not connected yet', async () => {
    renderRealApp(<RequireSession>protegido</RequireSession>);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByText('protegido')).toBeNull();
  });
});
