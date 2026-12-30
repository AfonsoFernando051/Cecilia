/** O espaço de quem toca sozinho nas telas da web (DEM-038, ADR-028). */
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { DashboardScreen } from '../dashboard/dashboard-screen';
import { EventScreen } from '../events/event-screen';
import { JoinMinistryScreen } from './join-ministry-screen';
import { ProfileScreen } from '../profile/profile-screen';
import { MinistriesScreen } from './ministries-screen';
import { MinistryScreen } from './ministry-screen';

const newAccount = (mock: MockApiClient) =>
  mock.client.session.signUp({
    displayName: 'Pessoa Sozinha',
    email: 'sozinha@exemplo.invalid',
    password: '12345678',
  });

/** Uma conta cujo único ambiente é o espaço pessoal. */
const alone = (ui: ReactElement, onOpen: (spaceId: string) => void = () => {}) =>
  renderApp(ui, {
    userId: null,
    setup: async (mock) => {
      await newAccount(mock);
      onOpen((await mock.client.ministries.openPersonalSpace()).id);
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
    await renderApp(<DashboardScreen />, { userId: null, setup: newAccount });

    expect(await screen.findByRole('link', { name: 'Criar evento' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Usar sozinho' })).toBeNull();
  });

  it('starts in the own space whoever takes part in ministries, until another is chosen', async () => {
    await renderApp(<DashboardScreen />, { justSignedIn: true });

    expect(await screen.findByRole('link', { name: 'Criar evento' })).toBeTruthy();
    expect(screen.queryByText(/Seu papel/)).toBeNull();
  });

  it('leaves creating or joining a ministry for whenever the person wants', async () => {
    await alone(<JoinMinistryScreen />);

    expect(await screen.findByLabelText('Nome do ministério')).toBeTruthy();
    expect(screen.getByLabelText('Código do convite')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Usar sozinho' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).toBeNull();
  });
});

describe('screens of the personal space', () => {
  it('shows no role on the dashboard, and leaves the name of the space to the selector', async () => {
    await alone(<DashboardScreen />);

    expect(await screen.findByRole('link', { name: 'Criar evento' })).toBeTruthy();
    expect(screen.queryByText('Meu espaço')).toBeNull();
    expect(screen.queryByText(/Coordenação|Seu papel/)).toBeNull();
  });

  it('is listed without role or member count', async () => {
    await alone(<MinistriesScreen />);

    const list = await screen.findByRole('list', { name: 'Meus ministérios' });
    expect(within(list).getByText('Meu espaço')).toBeTruthy();
    expect(within(list).queryByText(/membro|Coordenação/)).toBeNull();
  });

  it('has no members, roles or invitations, and leads to a ministry', async () => {
    let spaceId = '';
    function Space() {
      return <MinistryScreen ministryId={spaceId} />;
    }
    await alone(<Space />, (id) => {
      spaceId = id;
    });

    const link = await screen.findByRole('link', { name: 'Criar ou entrar em um ministério' });
    expect(link.getAttribute('href')).toBe('/ministries/join');
    expect(screen.getByText('Só você vê os eventos e repertórios deste espaço.')).toBeTruthy();
    for (const section of ['Membros', 'Papéis e permissões', 'Convites']) {
      expect(screen.queryByRole('heading', { name: section })).toBeNull();
    }
  });

  it('names the space on the profile without a role, and says deletion erases it', async () => {
    const user = userEvent.setup();
    await alone(<ProfileScreen />);

    const space = await screen.findByRole('link', { name: /Meu espaço/ });
    expect(space.textContent).toContain('Só você vê o que está aqui');
    expect(screen.queryByText(/Coordenação|membro/)).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Criar ou entrar em um ministério' }).getAttribute('href'),
    ).toBe('/ministries/join');
    await user.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
    expect(screen.getByRole('dialog').textContent).toMatch(/o que está no seu espaço são apagados/);
  });
});

describe('publishing a setlist', () => {
  async function confirmation(setup: (mock: MockApiClient) => Promise<string>) {
    const user = userEvent.setup();
    let eventId = '';
    function Event() {
      return <EventScreen eventId={eventId} />;
    }
    await renderApp(<Event />, {
      setup: async (mock) => {
        eventId = await setup(mock);
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Publicar repertório' }));
    return screen.getByRole('dialog', { name: 'Publicar repertório' }).textContent;
  }

  it('does not speak of members in the personal space', async () => {
    const text = await confirmation(async (mock) =>
      readyToPublish(mock, (await mock.client.ministries.openPersonalSpace()).id),
    );

    expect(text).toContain('Cria a revisão 1.');
    expect(text).not.toContain('anterior');
    expect(text).not.toContain('membros');
  });

  it('says who will see it in a ministry', async () => {
    const text = await confirmation((mock) => readyToPublish(mock, MOCK_IDS.ministries.parish));

    expect(text).toContain('Cria a revisão 1, visível aos membros.');
  });
});
