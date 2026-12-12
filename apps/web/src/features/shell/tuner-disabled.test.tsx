import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { DashboardScreen } from '../dashboard/dashboard-screen';
import { MusicianScreen } from '../musician-mode/musician-screen';
import { ProfileScreen } from '../profile/profile-screen';
import { AppShell } from './app-shell';

const { events } = MOCK_IDS;
const tunerLink = () => screen.queryByRole('link', { name: /afinador/i });

describe('the tuner with the build switch off', () => {
  beforeEach(() => vi.stubEnv('NEXT_PUBLIC_TUNER', 'off'));
  afterEach(() => vi.unstubAllEnvs());

  it('leaves the main navigation', async () => {
    await renderApp(<AppShell>conteúdo</AppShell>);
    await screen.findByText('conteúdo');

    const nav = screen.getByRole('navigation', { name: 'Principal' });

    expect(within(nav).queryByRole('link', { name: 'Afinador' })).toBeNull();
    expect(within(nav).getByRole('link', { name: 'Eventos' })).toBeTruthy();
  });

  it('leaves the home shortcuts', async () => {
    await renderApp(<DashboardScreen />);
    await screen.findByRole('link', { name: 'Novo evento' });

    expect(tunerLink()).toBeNull();
  });

  it('leaves the other sections of the profile', async () => {
    await renderApp(<ProfileScreen />);
    const sections = await screen.findByRole('navigation', { name: 'Mais seções' });

    expect(within(sections).queryByRole('link', { name: 'Afinador' })).toBeNull();
  });

  it('leaves the musician mode', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

    expect(tunerLink()).toBeNull();
  });
});
