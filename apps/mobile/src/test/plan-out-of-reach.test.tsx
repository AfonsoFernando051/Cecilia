import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { MusicianScreen } from '../features/musician/musician-screen';
import { SetlistSection } from '../features/setlists/setlist-section';
import { fakeApi, publishedSetlist } from './fake-api';
import { fakeFrames, measureSheet } from './fake-frames';
import { renderApp } from './render-app';
import { renderRealApp } from './render-real-app';

describe('with the plan out of reach (BR48)', () => {
  it('still offers to export the setlist', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await renderRealApp(<SetlistSection eventId="e1" eventType="rehearsal" date="2027-01-10" />, {
      send: fakeApi({
        'GET /me/entitlements': { status: 503, body: undefined },
        'GET /events/e1/setlist': { status: 200, body: publishedSetlist },
      }),
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Exportar repertório' }));
    const sheet = within(screen.getByTestId('action-sheet'));
    await fireEvent.press(sheet.getByRole('button', { name: 'Exportar revisão publicada' }));

    expect(alert).toHaveBeenLastCalledWith('Formato do arquivo', undefined, expect.any(Array));
    alert.mockRestore();
  });

  it('still opens the musician mode and scrolls by itself', async () => {
    const screenFrames = fakeFrames();
    await renderApp(<MusicianScreen eventId={MOCK_IDS.events.sundayMass} />, {
      frames: screenFrames.frames,
      setup: async ({ client }) => {
        client.plans.mine = () => Promise.reject(new ApiError('server'));
      },
    });
    await screen.findByText('Luz da Manhã');

    const sheet = await measureSheet();

    await fireEvent.press(screen.getByLabelText('Rolar automaticamente'));
    await screenFrames.advance(30);

    expect(sheet.scrolled()).toBeGreaterThan(0);
  });
});
