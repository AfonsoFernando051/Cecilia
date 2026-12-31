import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { DashboardScreen } from '../dashboard/dashboard-screen';
import { EventScreen } from '../events/event-screen';

const { events, users } = MOCK_IDS;
const open = (eventId: string, userId: string = users.ana) =>
  renderApp(<EventScreen eventId={eventId} />, { userId });
const roster = () => screen.findByRole('region', { name: 'Escala' });
const rowOf = async (name: string) => {
  const list = within(await roster()).getByRole('list', { name: 'Escala' });
  const row = within(list)
    .getAllByRole('listitem')
    .find((item) => item.textContent?.includes(name));
  if (!row) throw new Error(`${name} não está na escala`);
  return row;
};

describe('the roster on the event page (BR59)', () => {
  it('shows who is on it, what each one does and who goes', async () => {
    await open(events.sundayMass);

    expect(within(await roster()).getByText('1 vai · 1 não vai · 1 sem resposta')).toBeTruthy();
    expect((await rowOf('Ana Ribeiro')).textContent).toContain('Voz');
    expect(within(await rowOf('Ana Ribeiro')).getByText('Vai')).toBeTruthy();
    expect(within(await rowOf('Bruno Lima')).getByText('Sem resposta')).toBeTruthy();
    expect(within(await rowOf('Carla Souza')).getByText('Motivo: Estarei viajando.')).toBeTruthy();
  });

  it('lets a musician say they go, without what only the coordination does or reads', async () => {
    const user = userEvent.setup();
    await open(events.sundayMass, users.bruno);
    const section = within(await roster());
    expect(section.queryByRole('button', { name: 'Escalar alguém' })).toBeNull();
    expect(section.queryByText(/Motivo:/)).toBeNull();

    await user.click(section.getByRole('button', { name: 'Vou' }));

    await waitFor(async () =>
      expect(within(await rowOf('Bruno Lima')).getByText('Vai')).toBeTruthy(),
    );
    expect(section.getByRole('button', { name: 'Vou' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('takes an optional reason from who cannot go', async () => {
    const user = userEvent.setup();
    await open(events.sundayMass, users.bruno);
    const section = within(await roster());

    await user.click(section.getByRole('button', { name: 'Não posso' }));
    await user.type(section.getByLabelText('Motivo (opcional)'), 'Trabalho');
    await user.click(section.getByRole('button', { name: 'Avisar que não posso' }));

    await waitFor(async () =>
      expect(within(await rowOf('Bruno Lima')).getByText('Motivo: Trabalho')).toBeTruthy(),
    );
    expect(section.queryByLabelText('Motivo (opcional)')).toBeNull();
  });

  it('puts someone on the roster, with functions of the list and a new one', async () => {
    const user = userEvent.setup();
    await open(events.nextSundayMass);
    const section = within(await roster());
    await user.click(await section.findByRole('button', { name: 'Escalar alguém' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Escalar alguém' }));

    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(dialog.getByText('Escolha a pessoa.')).toBeTruthy();
    expect(dialog.getByText('Escolha ao menos uma função.')).toBeTruthy();

    await user.selectOptions(dialog.getByLabelText('Pessoa'), 'Bruno Lima');
    await user.click(dialog.getByRole('checkbox', { name: 'Violão' }));
    await user.type(dialog.getByLabelText('Outras funções'), 'Sanfona');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((await rowOf('Bruno Lima')).textContent).toContain('Violão, Sanfona');
  });

  it('changes the functions of someone and takes them off', async () => {
    const user = userEvent.setup();
    await open(events.sundayMass);
    const actions = async () =>
      user.click(await screen.findByRole('button', { name: 'Ações de Bruno Lima na escala' }));

    await actions();
    await user.click(screen.getByRole('button', { name: 'Mudar funções' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Funções de Bruno Lima' }));
    await user.click(dialog.getByRole('checkbox', { name: 'Voz' }));
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    await waitFor(async () =>
      expect((await rowOf('Bruno Lima')).textContent).toContain('Voz, Violão'),
    );

    await actions();
    await user.click(screen.getByRole('button', { name: 'Tirar da escala' }));
    await waitFor(async () => expect(within(await roster()).queryByText('Bruno Lima')).toBeNull());
  });

  it('is not shown to a musician when nobody is on it', async () => {
    await open(events.nextSundayMass, users.bruno);
    await screen.findByRole('heading', { level: 1, name: 'Missa das 10h' });
    await screen.findByRole('heading', { level: 2, name: 'Repertório' });

    expect(screen.queryByRole('region', { name: 'Escala' })).toBeNull();
  });

  it('only shows the past in a cancelled event', async () => {
    await open(events.cancelledMass);
    await screen.findByRole('heading', { level: 1, name: 'Missa da noite' });

    expect(screen.queryByRole('button', { name: 'Escalar alguém' })).toBeNull();
  });
});

describe('the roster on the home page', () => {
  it('leads the musician to what still waits for an answer', async () => {
    await renderApp(<DashboardScreen />, { userId: users.bruno });

    const waiting = within(await screen.findByRole('region', { name: 'Responda à escala' }));
    const link = waiting.getByRole('link', { name: /Missa das 10h/ });
    expect(link.getAttribute('href')).toBe(`/events/${events.sundayMass}`);
    expect(link.textContent).toContain('Violão');
    expect(link.textContent).toContain('Ministério de Música Exemplo');
  });

  it('says nothing to who has nothing to answer', async () => {
    await renderApp(<DashboardScreen />);
    await screen.findByRole('heading', { name: 'Agenda a seguir' });

    expect(screen.queryByRole('region', { name: 'Responda à escala' })).toBeNull();
  });
});

describe('while the roster of the event loads', () => {
  const openLoading = (userId: string) =>
    renderApp(<EventScreen eventId={events.nextSundayMass} />, {
      userId,
      setup: async ({ client }) => {
        vi.spyOn(client.rosters, 'get').mockReturnValue(new Promise(() => {}));
      },
    });

  it('keeps its place for who can build it: the repertoire does not move under a click', async () => {
    await openLoading(users.ana);
    await screen.findByRole('region', { name: 'Repertório' });

    expect(await screen.findByText('Carregando a escala')).toBeTruthy();
    // O espaço é o da escala vazia, sem oferecer o que ainda não dá para fazer.
    expect(screen.getByText(/^Ninguém na escala ainda/).closest('[aria-hidden]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Escalar alguém' })).toBeNull();
  });

  it('announces nothing to who may never see it', async () => {
    await openLoading(users.bruno);
    // O nome do ministério chega junto com o papel da pessoa nele.
    await screen.findByRole('region', { name: 'Repertório' });
    await screen.findByText('Ministério de Música Exemplo');

    expect(screen.queryByText('Carregando a escala')).toBeNull();
  });
});
