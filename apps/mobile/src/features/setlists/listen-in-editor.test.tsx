import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react-native';
import { setlistWithLinks } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { events } = MOCK_IDS;

describe('listening while preparing a setlist', () => {
  it('offers the recording of each song that has one', async () => {
    await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
      { setup: (mock) => setlistWithLinks(mock, 'mass') },
    );

    expect(
      await screen.findByRole('button', { name: 'Abrir Luz da Manhã no YouTube' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Abrir Aclamação de Exemplo no Spotify' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Abrir Perdão/ })).toBeNull();
  });
});
