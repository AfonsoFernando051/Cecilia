import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { DashboardScreen } from '../dashboard/dashboard-screen';
import { EventScreen } from '../events/event-screen';
import { EventsScreen } from '../events/events-screen';
import { EventInvitationLanding } from './event-invitation-landing';

const { events, users } = MOCK_IDS;

afterEach(() => window.history.replaceState(null, '', '/'));

/** Um convite para a missa do coral jovem, de que o Bruno não participa. */
async function invitation({ client, controls }: MockApiClient, then: string | null) {
  await controls.signInAs(users.carla);
  const { code } = await client.guests.createLink(events.youthMass);
  if (then) await controls.signInAs(then);
  else await client.session.signOut();
  return code;
}

describe('sharing an event (BR62)', () => {
  it.each([
    ['the home', DashboardScreen],
    ['the events page', EventsScreen],
  ])('starts from the icon on the card in %s', async (_place, Place) => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<Place />);

    const [share] = await screen.findAllByRole('button', {
      name: 'Compartilhar evento Missa das 10h',
    });
    if (!share) throw new Error('missing share button');
    await user.click(share);

    const dialog = await screen.findByRole('dialog', { name: 'Compartilhar evento' });
    const link = (await within(dialog).findByLabelText<HTMLInputElement>('Link do convite')).value;
    expect(link).toMatch(/\/event-invite#code=[\w-]{32}$/);
    const whatsApp = within(dialog).getByRole('link', { name: 'WhatsApp' });
    const sent = new URL(whatsApp.getAttribute('href') ?? '').searchParams.get('text');
    expect(sent).toContain('Convido você para tocar em “Missa das 10h”.\nMissa · ');
    expect(sent).toContain(link);
    expect(
      within(dialog).getByRole('link', { name: 'Copiar mensagem e abrir Instagram' }),
    ).toBeTruthy();
    expect((await mock.client.guests.of(events.sundayMass)).activeLinks).toBe(1);
  });

  it('starts from the menu of the event, shows who accepted and takes someone out', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<EventScreen eventId={events.sundayMass} />, {
      setup: async ({ client, controls }) => {
        const { code } = await client.guests.createLink(events.sundayMass);
        await client.session.signUp({
          displayName: 'Pessoa Nova',
          email: 'nova@exemplo.invalid',
          password: '12345678',
        });
        await client.guests.accept(code);
        await controls.signInAs(users.ana);
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Mais ações do evento' }));
    await user.click(screen.getByRole('button', { name: 'Compartilhar evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Compartilhar evento' });
    await user.click(
      await within(dialog).findByRole('button', { name: 'Tirar Pessoa Nova do evento' }),
    );

    expect(await within(dialog).findByText('Ninguém aceitou ainda.')).toBeTruthy();
    expect((await mock.client.guests.of(events.sundayMass)).guests).toEqual([]);
  });

  it('is not offered to who does not manage events', async () => {
    await renderApp(<EventsScreen />, { userId: users.bruno });

    await screen.findAllByText('Missa das 10h');
    expect(screen.queryByRole('button', { name: /^Compartilhar evento/ })).toBeNull();
  });
});

describe('an invitation to play in an event (BR62)', () => {
  const open = async (then: string | null) => {
    const app = await renderApp(<EventInvitationLanding />, {
      setup: async (mock) => {
        const code = await invitation(mock, then);
        window.history.replaceState(null, '', `/event-invite#code=${code}`);
      },
      justSignedIn: true,
    });
    expect(await screen.findByRole('heading', { name: 'Missa jovem' })).toBeTruthy();
    return app;
  };

  it('enters the event only when the person accepts', async () => {
    const { mock } = await open(users.bruno);
    expect(screen.getByText('Coral Jovem Exemplo convidou você para tocar em:')).toBeTruthy();
    expect(await mock.client.guests.mine()).toEqual([]);

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Aceitar convite' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/events/${events.youthMass}`));
    expect(await mock.client.guests.mine()).toHaveLength(1);
  });

  it('changes nothing when the person says not now', async () => {
    const { mock } = await open(users.bruno);

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Agora não' }));

    expect(router.replace).toHaveBeenCalledWith('/');
    expect(await mock.client.guests.mine()).toEqual([]);
  });

  it('shows the event without an account and asks to sign in before accepting', async () => {
    await open(null);
    expect(screen.queryByRole('button', { name: 'Aceitar convite' })).toBeNull();

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Entrar para aceitar' }));

    expect(await screen.findByLabelText('E-mail')).toBeTruthy();
    expect(window.location.hash).toMatch(/^#code=/);
  });

  it('explains a link that is incomplete', async () => {
    window.history.replaceState(null, '', '/event-invite#code=x');
    await renderApp(<EventInvitationLanding />);

    expect((await screen.findByRole('alert')).textContent).toMatch(/incompleto/);
  });
});

describe('the event of a guest (BR62)', () => {
  const asGuest = {
    userId: users.bruno,
    setup: async (mock: MockApiClient) => {
      const code = await invitation(mock, users.bruno);
      await mock.client.guests.accept(code);
    },
  };

  it('shows the published setlist and musician mode, with nothing to change', async () => {
    await renderApp(<EventScreen eventId={events.youthMass} />, asGuest);

    expect(await screen.findByText('A convite de Coral Jovem Exemplo')).toBeTruthy();
    expect(await screen.findByRole('link', { name: 'Abrir modo músico' })).toBeTruthy();
    expect(screen.getByText(/como convidado: vê o repertório publicado/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Editar evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mais ações do evento' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Publicar/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Compartilhar o repertório' })).toBeNull();
  });

  it('is listed in the home and in the events page, saying who invited', async () => {
    const { unmount } = await renderApp(<DashboardScreen />, asGuest);
    const home = await screen.findByRole('list', { name: 'Como convidado' });
    expect(within(home).getByText('Missa jovem')).toBeTruthy();
    expect(within(home).getByText('A convite de Coral Jovem Exemplo')).toBeTruthy();
    unmount();

    await renderApp(<EventsScreen />, asGuest);
    const list = await screen.findByRole('list', { name: 'Como convidado' });
    expect(within(list).getByText('Missa jovem')).toBeTruthy();
  });

  it('can be left after confirming', async () => {
    const { mock } = await renderApp(<EventScreen eventId={events.youthMass} />, asGuest);

    fireEvent.click(await screen.findByRole('button', { name: 'Sair do evento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sair do evento' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/'));
    expect(await mock.client.guests.mine()).toEqual([]);
  });
});
