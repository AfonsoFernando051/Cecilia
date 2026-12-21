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

  it('opens the musician mode on a playlist copy, and returns to the copies from it (BR36)', async () => {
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

  it('opens the vocal training, and moves inside the offline entry (BR50)', async () => {
    setLocation('/offline', 'vocal=');
    const { unmount } = await renderApp(<OfflineEntry />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Treino vocal' })).toBeTruthy();
    const hrefOf = (name: RegExp) => screen.getByRole('link', { name }).getAttribute('href');
    expect(hrefOf(/Sirene/)).toBe('/offline?vocal=siren');
    expect(hrefOf(/Vibrato/)).toBe('/offline?vocal=vibrato');
    expect(hrefOf(/Minha extensão/)).toBe('/offline?vocal=span');
    expect(hrefOf(/Voltar/)).toBe('/offline');
    unmount();

    setLocation('/offline', 'vocal=vibrato');
    await renderApp(<OfflineEntry />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Vibrato' })).toBeTruthy();
    expect(hrefOf(/Voltar/)).toBe('/offline?vocal=');
  });

  it('goes to the list when the address names no exercise', async () => {
    setLocation('/offline', 'vocal=opera');
    await renderApp(<OfflineEntry />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Treino vocal' })).toBeTruthy();
  });

  it('offers the vocal training and the metronome next to the copies of the device', async () => {
    setLocation('/offline', '');
    await renderApp(<OfflineEntry />);
    expect((await screen.findByRole('link', { name: 'Treino vocal' })).getAttribute('href')).toBe(
      '/offline?vocal=',
    );
    expect(screen.getByRole('link', { name: 'Abrir o metrônomo' }).getAttribute('href')).toBe(
      '/metronome?back=%2Foffline',
    );
  });
});
