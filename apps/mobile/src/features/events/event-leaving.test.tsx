import { MOCK_IDS } from '@missa/api-client/mock';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Alert, Text } from 'react-native';
import { MobileProviders } from '../../providers/mobile-providers';
import { TEST_NOW } from '../../test/render-app';
import { signedInMock } from '../../test/weekend-mass';
import { EventScreen } from './event-screen';

// Com o roteador de verdade: é ele que segura a saída da tela.
jest.unmock('expo-router');

const { events } = MOCK_IDS;
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
beforeEach(() => alert.mockClear());

async function openEvent() {
  const mock = await signedInMock();
  await renderRouter(
    {
      _layout: () => (
        <MobileProviders mode="demo" mock={mock} clock={() => new Date(TEST_NOW)}>
          <Stack screenOptions={{ headerShown: false }} />
        </MobileProviders>
      ),
      index: () => <Text>Lista de eventos</Text>,
      event: () => <EventScreen eventId={events.sundayMass} />,
    },
    { initialUrl: '/' },
  );
  await act(async () => router.push('/event'));
  await screen.findByRole('button', { name: 'Mais ações de Luz da Manhã' });
}

async function removeSong() {
  await fireEvent.press(screen.getByRole('button', { name: 'Mais ações de Luz da Manhã' }));
  await fireEvent.press(
    within(screen.getByTestId('action-sheet')).getByRole('button', {
      name: 'Remover Luz da Manhã',
    }),
  );
  await screen.findByText(/^Há alterações ainda não salvas\./);
}

const leave = () => act(async () => router.back());

describe('leaving an event with the setlist not saved (DEM-177)', () => {
  it('asks first, and stays with the changes', async () => {
    await openEvent();
    await removeSong();

    await leave();

    const [title, , buttons] = alert.mock.calls[0] ?? [];
    expect(title).toBe('Sair do evento sem salvar?');
    expect(buttons?.map(({ text }) => text)).toEqual(['Voltar', 'Sair sem salvar']);
    expect(screen.getByText(/^Há alterações ainda não salvas\./)).toBeTruthy();
    expect(screen).toHavePathname('/event');
  });

  it('leaves when the person confirms', async () => {
    await openEvent();
    await removeSong();
    await leave();

    await act(async () => alert.mock.calls[0]?.[2]?.[1]?.onPress?.());

    await waitFor(() => expect(screen).toHavePathname('/'));
  });

  it('leaves without asking when nothing is waiting to be saved', async () => {
    await openEvent();

    await leave();

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(alert).not.toHaveBeenCalled();
  });
});
