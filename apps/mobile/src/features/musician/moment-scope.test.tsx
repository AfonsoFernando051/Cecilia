/** Tocar só um momento do repertório (BR82). */
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { MusicianScreen } from './musician-screen';

const { ministries, events } = MOCK_IDS;
const NAMES = ['Animação', 'Animação', 'Palestra', 'Envio'];

async function playRetreat(momentOnly: boolean) {
  let eventId = '';
  const onOpenTuner = jest.fn();
  const setup = async (mock: MockApiClient) => {
    ({ id: eventId } = await mock.client.events.create({
      ministryId: ministries.parish,
      type: 'retreat',
      title: 'Retiro de exemplo',
      startsAt: '2027-01-08T22:00:00.000Z',
      endDate: '2027-01-10',
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Casa de retiros (fictícia)',
    }));
    const sunday = await mock.client.setlists.get(events.sundayMass);
    const items = (sunday.published?.items ?? [])
      .slice(0, NAMES.length)
      .map((item, index) => ({ ...item, moment: null, momentName: NAMES[index] ?? null }));
    await mock.client.setlists.saveDraft(eventId, { items }, 1);
    await mock.client.setlists.publish(eventId, 'key-1');
  };
  function Retreat() {
    return (
      <MusicianScreen
        eventId={eventId}
        initialItemKey="sm-1"
        momentOnly={momentOnly}
        onOpenTuner={onOpenTuner}
      />
    );
  }
  await renderApp(<Retreat />, { setup });
  await screen.findByText('Luz da Manhã');
  return { onOpenTuner };
}

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const openPicker = () => press(/Escolher o que tocar$/);

describe('playing only one moment (BR82)', () => {
  it('stays in the moment and says when it ends and what comes next', async () => {
    const { onOpenTuner } = await playRetreat(true);
    expect(screen.getByText('1 de 2')).toBeTruthy();

    await press('Próxima');
    expect(screen.getByText('2 de 2')).toBeTruthy();
    expect(screen.getByText('A seguir: Palestra')).toBeTruthy();
    await press('Abrir o afinador');
    expect(onOpenTuner).toHaveBeenLastCalledWith(2, true);

    await press('Próximo momento: Palestra');
    expect(screen.getByText('1 de 1')).toBeTruthy();
    expect(screen.getByText('Palestra')).toBeTruthy();
  });

  it('lets the musician choose a moment, a song or the whole setlist', async () => {
    await playRetreat(false);
    expect(screen.getByText('1 de 4')).toBeTruthy();

    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'Animação, 2 músicas' }));
    expect(screen.queryByTestId('moment-picker')).toBeNull();
    expect(screen.getByText('1 de 2')).toBeTruthy();

    await openPicker();
    await fireEvent.press(
      within(screen.getByTestId('moment-picker')).getByRole('button', {
        name: 'Perdão, Senhor (exemplo)',
      }),
    );
    expect(screen.getByText('2 de 2')).toBeTruthy();

    await openPicker();
    await fireEvent.press(screen.getByRole('radio', { name: 'Todo o repertório, 4 músicas' }));
    expect(screen.getByText('2 de 4')).toBeTruthy();
  });
});
