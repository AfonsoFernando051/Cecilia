/** O espaço de quem toca sozinho nas telas do app (DEM-038, ADR-028). */
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { EventScreen } from '../features/events/event-screen';
import { HomeScreen } from '../features/home/home-screen';
import { MinistryScreen } from '../features/ministry/ministry-screen';
import { JoinMinistryScreen } from '../features/ministry/join-ministry-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { renderApp } from './render-app';
import { router } from './router-mock';

const newAccount = (mock: MockApiClient) =>
  mock.client.session.signUp({
    displayName: 'Pessoa Sozinha',
    email: 'sozinha@exemplo.invalid',
    password: '12345678',
  });

/** Uma conta cujo único ambiente é o espaço pessoal. */
const alone = (ui: ReactElement) =>
  renderApp(ui, {
    userId: null,
    setup: async (mock) => {
      await newAccount(mock);
      await mock.client.ministries.openPersonalSpace();
    },
  });

/** Um ensaio com uma música no rascunho, pronto para publicar. */
async function readyToPublish(mock: MockApiClient, ministryId: string): Promise<string> {
  const { client } = mock;
  const event = await client.events.create({
    ministryId,
    type: 'rehearsal',
    title: 'Estudo',
    startsAt: '2026-12-06T13:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Em casa',
  });
  const { latest } = await client.songs.get(MOCK_IDS.songs.morningLight);
  await client.setlists.saveDraft(
    event.id,
    {
      items: [
        {
          itemKey: 'x',
          songId: MOCK_IDS.songs.morningLight,
          songVersionId: latest.id,
          moment: null,
          momentName: null,
          eventKey: latest.originalKey,
        },
      ],
    },
    (await client.setlists.get(event.id)).draftVersion,
  );
  return event.id;
}

describe('the first access', () => {
  it('asks for no choice: a new account is already in its own space', async () => {
    await renderApp(<HomeScreen />, { userId: null, setup: newAccount });

    expect(await screen.findByText('Meu espaço')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Usar sozinho' })).toBeNull();
  });

  it('starts in the own space whoever takes part in ministries, until another is chosen', async () => {
    await renderApp(<HomeScreen />, { justSignedIn: true });

    expect(await screen.findByRole('button', { name: 'Criar evento' })).toBeTruthy();
    expect(screen.queryByText(/Seu papel/)).toBeNull();
  });

  it('leaves creating or joining a ministry for whenever the person wants', async () => {
    await alone(<JoinMinistryScreen />);

    await screen.findByText('Entrar com convite');
    expect(screen.queryByRole('button', { name: 'Usar sozinho' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).toBeNull();
  });
});

describe('screens of the personal space', () => {
  it('shows no role on the home screen', async () => {
    await alone(<HomeScreen />);

    // Sem eventos, criar é a ação do estado vazio.
    expect(await screen.findByRole('button', { name: 'Criar evento' })).toBeTruthy();
    expect(screen.getByText('Meu espaço')).toBeTruthy();
    expect(screen.queryByText(/Seu papel/)).toBeNull();
  });

  it('has no members, roles or invitations, and leads to a ministry', async () => {
    await alone(<MinistryScreen />);

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Criar ou entrar em um ministério' }),
    );

    expect(router.push).toHaveBeenCalledWith('/join');
    expect(screen.getByText('Só você vê os eventos e repertórios deste espaço.')).toBeTruthy();
    for (const section of ['Membros', 'Papéis e permissões', 'Convites']) {
      expect(screen.queryByText(section)).toBeNull();
    }
  });

  it('names the space on the profile without a role, and says deletion erases it', async () => {
    await alone(<ProfileScreen />);

    expect(await screen.findByText('Meu espaço')).toBeTruthy();
    expect(screen.queryByText(/Coordenação/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir minha conta' }));
    expect(
      screen.getByText(/seus dados pessoais e o que está no seu espaço são apagados/),
    ).toBeTruthy();
  });
});

describe('publishing a setlist', () => {
  async function openConfirmation(setup: (mock: MockApiClient) => Promise<string>) {
    let eventId = '';
    function Event() {
      return <EventScreen eventId={eventId} />;
    }
    await renderApp(<Event />, {
      setup: async (mock) => {
        eventId = await setup(mock);
      },
    });
    await fireEvent.press(await screen.findByRole('button', { name: 'Publicar repertório' }));
  }

  it('does not speak of members in the personal space', async () => {
    await openConfirmation(async (mock) =>
      readyToPublish(mock, (await mock.client.ministries.openPersonalSpace()).id),
    );

    expect(
      screen.getByText('Cria a revisão 1. A anterior não muda. Publicação simulada.'),
    ).toBeTruthy();
    expect(screen.queryByText(/visível aos membros/)).toBeNull();
  });

  it('says who will see it in a ministry', async () => {
    await openConfirmation((mock) => readyToPublish(mock, MOCK_IDS.ministries.parish));

    expect(screen.getByText(/Cria a revisão 1, visível aos membros\./)).toBeTruthy();
  });
});
