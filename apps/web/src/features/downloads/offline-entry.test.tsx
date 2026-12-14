import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp, TEST_NOW } from '../../test/render-app';
import { OfflineEntry } from './offline-entry';

const { events } = MOCK_IDS;

describe('OfflineEntry', () => {
  it('opens the musician mode at the item in the address, as the tuner returns to it', async () => {
    setLocation('/offline', `event=${events.sundayMass}&item=2`);

    await renderApp(<OfflineEntry />);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Perdão, Senhor (exemplo)' }),
    ).toBeTruthy();
  });

  it('starts at the first item when the address has none', async () => {
    setLocation('/offline', `event=${events.sundayMass}`);

    await renderApp(<OfflineEntry />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeTruthy();
  });

  it('opens the musician mode on a playlist copy, and returns to the copies from it (BR34)', async () => {
    const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
    await mock.client.playlists.save(created.id, {
      name: created.name,
      songIds: ['song-presence', MOCK_IDS.songs.morningLight],
      revision: 1,
    });
    setLocation('/offline', `playlist=${created.id}&item=2`);

    await renderApp(<OfflineEntry />, { mock });

    expect(await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeTruthy();
    expect(screen.getByText('2 de 2')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sair do modo músico' }).getAttribute('href')).toBe(
      '/offline',
    );
  });
});
