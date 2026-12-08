/** O espaço de quem toca sozinho nas telas da web (DEM-038, ADR-028). */
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { DashboardScreen } from '../dashboard/dashboard-screen';
import { EventScreen } from '../events/event-screen';
import { OnboardingScreen } from '../onboarding/onboarding-screen';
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

const useAlone = () => screen.queryByRole('button', { name: 'Usar sozinho' });

describe('choosing to play alone', () => {
  it('opens the personal space on the first access and goes home', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<OnboardingScreen />, { userId: null, setup: newAccount });

    await user.click(await screen.findByRole('button', { name: 'Usar sozinho' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect((await mock.client.ministries.listMine()).map((m) => m.ministry.kind)).toEqual([
      'personal',
    ]);
  });

  it('is offered to a member of a ministry only until the space exists', async () => {
    await renderApp(<OnboardingScreen />, { userId: MOCK_IDS.users.ana });
    expect(await screen.findByRole('button', { name: 'Usar sozinho' })).toBeTruthy();
  });

  it('is not offered to whoever already has the space', async () => {
    await alone(<OnboardingScreen />);

    await screen.findByRole('heading', { name: 'Entrar com convite' });
    await waitFor(() => expect(useAlone()).toBeNull());
  });
});

describe('screens of the personal space', () => {
  it('shows no role on the dashboard', async () => {
    await alone(<DashboardScreen />);

    expect(await screen.findByRole('link', { name: 'Novo evento' })).toBeTruthy();
    expect(screen.getByText('Meu espaço')).toBeTruthy();
    expect(screen.queryByText(/Coordenação/)).toBeNull();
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
    expect(link.getAttribute('href')).toBe('/onboarding');
    expect(screen.getByText('Só você vê os eventos e repertórios deste espaço.')).toBeTruthy();
    for (const section of ['Membros', 'Papéis e permissões', 'Convites']) {
      expect(screen.queryByRole('heading', { name: section })).toBeNull();
    }
  });

  it('names the space on the profile without a role, and says deletion erases it', async () => {
    const user = userEvent.setup();
    await alone(<ProfileScreen />);

    expect(await screen.findByText('Meu espaço')).toBeTruthy();
    expect(screen.queryByText(/Coordenação/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Excluir minha conta' }));
    expect(screen.getByText(/O que está no seu espaço pessoal é apagado junto/)).toBeTruthy();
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

    expect(text).toContain('Cria a revisão 1. A revisão anterior não muda.');
    expect(text).not.toContain('membros');
  });

  it('says who will see it in a ministry', async () => {
    const text = await confirmation((mock) => readyToPublish(mock, MOCK_IDS.ministries.parish));

    expect(text).toContain('Cria a revisão 1, visível aos membros.');
  });
});
