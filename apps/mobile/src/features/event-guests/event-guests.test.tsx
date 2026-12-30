import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { EventScreen } from '../events/event-screen';
import { EventsScreen } from '../events/events-screen';
import { EventInvitationScreen } from './event-invitation-screen';

const { events, users } = MOCK_IDS;

beforeEach(() => {
  process.env.EXPO_PUBLIC_INVITATION_ORIGIN = 'https://cecilia.example';
});
afterEach(() => {
  delete process.env.EXPO_PUBLIC_INVITATION_ORIGIN;
});

/** Um convite para a missa do coral jovem, de que o Bruno não participa. */
async function invitation({ client, controls }: MockApiClient, then: string | null) {
  await controls.signInAs(users.carla);
  const { code } = await client.guests.createLink(events.youthMass);
  if (then) await controls.signInAs(then);
  else await client.session.signOut();
  return code;
}

describe('sharing an event (BR62)', () => {
  it('starts from the icon on the card and sends the invitation by WhatsApp', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { mock } = await renderApp(<EventsScreen />);

    const [share] = await screen.findAllByRole('button', {
      name: 'Compartilhar evento Missa das 10h',
    });
    if (!share) throw new Error('missing share button');
    await fireEvent.press(share);
    await fireEvent.press(await screen.findByRole('button', { name: 'WhatsApp' }));

    await waitFor(() => expect(open).toHaveBeenCalled());
    const sent = new URL(String(open.mock.calls[0]?.[0])).searchParams.get('text');
    expect(sent).toContain('Convido você para tocar em “Missa das 10h”.\nMissa · ');
    expect(sent).toMatch(/https:\/\/cecilia\.example\/event-invite#code=[\w-]{32}$/);
    expect((await mock.client.guests.of(events.sundayMass)).activeLinks).toBe(1);
  });

  it('starts from the menu of the event', async () => {
    await renderApp(<EventScreen eventId={events.sundayMass} />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await fireEvent.press(
      within(screen.getByTestId('action-sheet')).getByRole('button', {
        name: 'Compartilhar evento',
      }),
    );

    expect(await screen.findByLabelText('Link do convite')).toBeTruthy();
    expect(screen.getByText('Ninguém aceitou ainda.')).toBeTruthy();
  });

  it('is not offered to who does not manage events', async () => {
    await renderApp(<EventsScreen />, { userId: users.bruno });

    await screen.findAllByText('Missa das 10h');
    expect(screen.queryByRole('button', { name: /^Compartilhar evento/ })).toBeNull();
  });
});

describe('an invitation to play in an event (BR62)', () => {
  const open = async (then: string | null) => {
    let code = '';
    const Received = () => <EventInvitationScreen code={code} />;
    const app = await renderApp(<Received />, {
      setup: async (mock) => {
        code = await invitation(mock, then);
      },
    });
    expect(await screen.findByText('Missa jovem')).toBeTruthy();
    return app;
  };

  it('enters the event only when the person accepts', async () => {
    const { mock } = await open(users.bruno);
    expect(await mock.client.guests.mine()).toEqual([]);

    await fireEvent.press(await screen.findByRole('button', { name: 'Aceitar convite' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/events/${events.youthMass}`));
    expect(await mock.client.guests.mine()).toHaveLength(1);
  });

  it('shows the event without an account and asks to sign in before accepting', async () => {
    await open(null);
    expect(screen.queryByRole('button', { name: 'Aceitar convite' })).toBeNull();

    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar para aceitar' }));

    expect(await screen.findByLabelText('E-mail')).toBeTruthy();
  });
});

describe('the event of a guest (BR62)', () => {
  const asGuest = {
    userId: users.bruno,
    setup: async (mock: MockApiClient) => {
      await mock.client.guests.accept(await invitation(mock, users.bruno));
    },
  };

  it('shows the published setlist with nothing to change, and can be left', async () => {
    const { mock } = await renderApp(<EventScreen eventId={events.youthMass} />, asGuest);

    expect(await screen.findByText('A convite de Coral Jovem Exemplo')).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Abrir modo músico' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Editar evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mais ações do evento' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair do evento' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(await mock.client.guests.mine()).toEqual([]);
  });

  it('is listed in the events page, saying who invited', async () => {
    await renderApp(<EventsScreen />, asGuest);

    const list = await screen.findByTestId('guest-events');
    expect(within(list).getByText('Missa jovem')).toBeTruthy();
    expect(within(list).getByText('A convite de Coral Jovem Exemplo')).toBeTruthy();
  });
});
