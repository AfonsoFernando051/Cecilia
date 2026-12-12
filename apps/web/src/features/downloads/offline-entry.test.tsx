import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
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
});
