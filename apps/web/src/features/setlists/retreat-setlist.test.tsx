import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { ministries, events, users } = MOCK_IDS;
const retreat = {
  ministryId: ministries.parish,
  type: 'retreat',
  title: 'Retiro de exemplo',
  startsAt: '2027-01-08T22:00:00.000Z',
  endDate: '2027-01-10',
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Casa de retiros (fictícia)',
} as const;

async function openRetreat(prepare?: (mock: MockApiClient) => Promise<void>) {
  const user = userEvent.setup();
  let eventId = '';
  const createRetreat = async (mock: MockApiClient) => {
    ({ id: eventId } = await mock.client.events.create(retreat));
    await prepare?.(mock);
  };
  // O ID do evento só existe depois do `setup`; a tela o recebe por uma função.
  function Retreat() {
    return <SetlistSection eventId={eventId} eventType="retreat" date="2027-01-08" />;
  }
  const view = await renderApp(<Retreat />, { setup: createRetreat });
  await screen.findByLabelText('Nome do novo momento');
  return { ...view, user, eventId };
}

async function chooseFrom(user: UserEvent, dialogName: string, song: string) {
  const dialog = await screen.findByRole('dialog', { name: dialogName });
  await user.type(within(dialog).getByLabelText('Buscar no catálogo'), song);
  await user.click(await within(dialog).findByRole('button', { name: `Escolher ${song}` }));
}

async function addMoment(user: UserEvent, name: string, song: string) {
  await user.type(screen.getByLabelText('Nome do novo momento'), name);
  await user.click(screen.getByRole('button', { name: 'Escolher a primeira música' }));
  await chooseFrom(user, `Adicionar música: ${name}`, song);
  await screen.findByRole('heading', { level: 3, name });
}

async function addTo(user: UserEvent, moment: string, song: string) {
  await user.click(screen.getByRole('button', { name: `Adicionar música em ${moment}` }));
  await chooseFrom(user, `Adicionar música: ${moment}`, song);
}

const songsOf = (moment: string) =>
  within(screen.getByRole('list', { name: `Músicas de ${moment}` }))
    .getAllByRole('heading', { level: 4 })
    .map((heading) => heading.textContent);

const moments = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

describe('SetlistSection of a retreat', () => {
  it('has no mass moments to fill, only the ones the coordination creates', async () => {
    await openRetreat();

    expect(screen.getByText(/Crie o primeiro momento do retiro/)).toBeTruthy();
    expect(screen.queryByText('Momentos sem música')).toBeNull();
    expect(screen.getByRole('button', { name: 'Escolher a primeira música' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('puts several songs in one moment and saves them with its name', async () => {
    const { user, mock, eventId } = await openRetreat();

    await addMoment(user, 'Adoração', 'Presença');
    await addTo(user, 'Adoração', 'Pão e Vinho');

    await waitFor(() => expect(songsOf('Adoração')).toEqual(['Presença', 'Pão e Vinho']));
    expect(screen.getByLabelText('Nome do novo momento')).toHaveProperty('value', '');
    expect(screen.queryByRole('combobox', { name: 'Momento de Presença' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    const { items } = (await mock.client.setlists.get(eventId)).draft;
    expect(items.map((item) => [item.momentName, item.moment])).toEqual([
      ['Adoração', null],
      ['Adoração', null],
    ]);
  });

  it('reorders songs inside a moment and whole moments', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Acolhida', 'Presença');
    await addTo(user, 'Acolhida', 'Pão e Vinho');
    await addMoment(user, 'Envio', 'Envio');

    await user.click(await screen.findByRole('button', { name: 'Mais ações de Pão e Vinho' }));
    expect(screen.getByRole('button', { name: 'Descer Pão e Vinho' })).toHaveProperty(
      'disabled',
      true,
    );
    await user.click(screen.getByRole('button', { name: 'Subir Pão e Vinho' }));
    expect(songsOf('Acolhida')).toEqual(['Pão e Vinho', 'Presença']);

    await user.click(screen.getByRole('button', { name: 'Subir o momento Envio' }));
    expect(moments()).toEqual(['Envio', 'Acolhida']);
  });

  it('moves a song to another moment or to none (BR74)', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Acolhida', 'Presença');
    await addMoment(user, 'Envio', 'Envio');
    const change = async (to: string) => {
      await user.click(await screen.findByRole('button', { name: 'Mais ações de Presença' }));
      await user.click(screen.getByRole('button', { name: 'Mudar momento de Presença' }));
      const dialog = await screen.findByRole('dialog', { name: 'Mudar momento de Presença' });
      await user.selectOptions(within(dialog).getByLabelText('Momento'), to);
      await user.click(within(dialog).getByRole('button', { name: 'Mudar momento' }));
    };

    await change('Envio');
    expect(songsOf('Envio')).toEqual(['Envio', 'Presença']);

    await change('Sem momento');
    expect(songsOf('Sem momento')).toEqual(['Presença']);
    expect(moments()).toEqual(['Acolhida', 'Envio', 'Sem momento']);
  });

  it('renames a moment, refusing the name of another one', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Acolhida', 'Presença');
    await addMoment(user, 'Envio', 'Envio');

    await user.click(screen.getByRole('button', { name: 'Renomear o momento Acolhida' }));
    const field = screen.getByLabelText('Novo nome de Acolhida');
    await user.clear(field);
    await user.type(field, 'envio');
    await user.click(screen.getByRole('button', { name: 'Salvar nome' }));
    expect(screen.getByText('Já existe um momento com esse nome.')).toBeTruthy();

    await user.clear(field);
    await user.type(field, 'Chegada');
    await user.click(screen.getByRole('button', { name: 'Salvar nome' }));

    expect(moments()).toEqual(['Chegada', 'Envio']);
  });

  it('shows the published retreat with the name of each moment', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Adoração', 'Presença');
    // Os músicos ainda não têm o que tocar neste momento.
    expect(screen.queryByRole('link', { name: /^Tocar momento/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    await user.click(screen.getByRole('button', { name: 'Publicar repertório' }));
    await user.click(await screen.findByRole('button', { name: 'Publicar (simulado)' }));

    expect(await screen.findByText('Publicado: revisão 1')).toBeTruthy();
    const playing = screen.getByRole('link', { name: 'Tocar momento: Adoração' });
    expect(playing.getAttribute('href')).toMatch(/&scope=moment$/);
    expect(screen.getByRole('link', { name: 'Presença' }).getAttribute('href')).toBe(
      playing.getAttribute('href'),
    );
  });

  it('shows a member the name of each moment in the publication', async () => {
    let eventId = '';
    function Retreat() {
      return <SetlistSection eventId={eventId} eventType="retreat" date="2027-01-08" />;
    }

    await renderApp(<Retreat />, {
      setup: async (mock) => {
        ({ id: eventId } = await mock.client.events.create(retreat));
        const sunday = await mock.client.setlists.get(events.sundayMass);
        const items = (sunday.published?.items ?? [])
          .slice(0, 2)
          .map((item) => ({ ...item, moment: null, momentName: 'Adoração' }));
        await mock.client.setlists.saveDraft(eventId, { items }, 1);
        await mock.client.setlists.publish(eventId, 'key-1');
        await mock.controls.signInAs(users.bruno);
      },
    });

    await screen.findByRole('heading', { level: 3, name: 'Adoração' });
    await waitFor(() => expect(songsOf('Adoração')).toHaveLength(2));
    // Quem só toca também abre o modo músico direto no momento (BR82).
    expect(screen.getByRole('link', { name: 'Tocar momento: Adoração' }).getAttribute('href')).toBe(
      `/play/${eventId}?itemKey=sm-1&scope=moment`,
    );
  });
});

describe('SetlistSection with moments still without songs (BR75)', () => {
  async function addEmpty(user: UserEvent, name: string) {
    await user.type(screen.getByLabelText('Nome do novo momento'), name);
    await user.click(screen.getByRole('button', { name: 'Adicionar momento' }));
  }

  it('saves the structure before any song is chosen, but does not publish it', async () => {
    const { user, mock, eventId } = await openRetreat();

    await addEmpty(user, 'Acolhida');
    await addEmpty(user, 'Envio');

    expect(moments()).toEqual(['Acolhida', 'Envio']);
    expect(screen.getAllByText('Ainda sem música.')).toHaveLength(2);
    expect(screen.queryByText(/Crie o primeiro momento/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Publicar repertório' })).toHaveProperty(
      'disabled',
      true,
    );
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));
    await screen.findByText('Rascunho salvo.');
    expect((await mock.client.setlists.get(eventId)).draft).toEqual({
      items: [],
      moments: ['Acolhida', 'Envio'],
    });
  });

  it('refuses the name of a moment that already exists, even without songs', async () => {
    const { user } = await openRetreat();
    await addEmpty(user, 'Envio');
    await addEmpty(user, 'envio');

    expect(screen.getByText('Já existe um momento com esse nome.')).toBeTruthy();
    expect(moments()).toEqual(['Envio']);
  });

  it('removes an empty moment at once and asks before removing one with songs', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Acolhida', 'Presença');
    await addEmpty(user, 'Envio');

    await user.click(screen.getByRole('button', { name: 'Remover o momento Envio' }));
    expect(moments()).toEqual(['Acolhida']);

    await user.click(screen.getByRole('button', { name: 'Remover o momento Acolhida' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remover o momento Acolhida' });
    expect(within(dialog).getByText(/tem 1 música\. O que fazer com ela/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Remover também a música' }));
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
  });

  it('can keep the songs of a removed moment', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Acolhida', 'Presença');
    await addEmpty(user, 'Envio');

    await user.click(screen.getByRole('button', { name: 'Remover o momento Acolhida' }));
    await user.click(await screen.findByRole('button', { name: 'Manter em "Sem momento"' }));

    expect(moments()).toEqual(['Envio', 'Sem momento']);
    expect(songsOf('Sem momento')).toEqual(['Presença']);
  });

  it('says which moments stay out when publishing', async () => {
    const { user } = await openRetreat();
    await addMoment(user, 'Acolhida', 'Presença');
    await addEmpty(user, 'Envio');

    await user.click(screen.getByRole('button', { name: 'Publicar repertório' }));

    expect(await screen.findByText('Sem música, não será publicado: Envio.')).toBeTruthy();
  });
});

describe('SetlistSection with moment templates (BR74)', () => {
  const template = {
    type: 'retreat',
    name: 'Retiro curto',
    description: '',
    moments: ['Acolhida', 'Envio'],
  } as const;

  it('starts from a template of the type of the event, still to be saved', async () => {
    const { user, mock, eventId } = await openRetreat(async ({ client }) => {
      await client.momentTemplates.create(template);
      await client.momentTemplates.create({ ...template, type: 'wedding', name: 'De casamento' });
    });

    await user.click(screen.getByRole('button', { name: 'Começar com um template' }));
    const dialog = await screen.findByRole('dialog', { name: 'Começar com um template' });
    const use = await within(dialog).findByRole('button', { name: 'Usar template Retiro curto' });
    expect(within(dialog).getByText('Acolhida · Envio')).toBeTruthy();
    expect(within(dialog).queryByText('De casamento')).toBeNull();
    await user.click(use);

    expect(moments()).toEqual(['Acolhida', 'Envio']);
    expect(screen.getByText(/Momentos do template no rascunho/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Começar com um template' })).toBeNull();
    expect((await mock.client.setlists.get(eventId)).draft).toEqual({ items: [] });
  });

  it('says there is none of this type and leads to a new one', async () => {
    const { user } = await openRetreat();

    await user.click(screen.getByRole('button', { name: 'Começar com um template' }));

    expect(await screen.findByText('Você ainda não tem template de retiro.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Novo template' })).toBeTruthy();
  });

  it('keeps the moments as a template, without the songs', async () => {
    const { user, mock } = await openRetreat();
    expect(screen.queryByRole('button', { name: 'Salvar momentos como template' })).toBeNull();
    await addMoment(user, 'Acolhida', 'Presença');

    await user.click(screen.getByRole('button', { name: 'Salvar momentos como template' }));
    await user.type(await screen.findByLabelText('Nome do template'), 'Do retiro');
    await user.click(screen.getByRole('button', { name: 'Criar template' }));

    expect(await screen.findByText(/^Template salvo\./)).toBeTruthy();
    const [saved] = await mock.client.momentTemplates.list();
    expect(saved).toMatchObject({ type: 'retreat', name: 'Do retiro', moments: ['Acolhida'] });
    expect(JSON.stringify(saved)).not.toContain('Presença');
  });
});

describe('SetlistSection of a wedding (BR63)', () => {
  it('names the moments, with an example of the ceremony, and publishes them', async () => {
    const user = userEvent.setup();
    let eventId = '';
    function Wedding() {
      return <SetlistSection eventId={eventId} eventType="wedding" date="2027-01-09" />;
    }
    const { mock } = await renderApp(<Wedding />, {
      setup: async (api) => {
        ({ id: eventId } = await api.client.events.create({
          ...retreat,
          type: 'wedding',
          title: 'Casamento de exemplo',
          endDate: null,
        }));
      },
    });
    const name = await screen.findByLabelText('Nome do novo momento');
    expect(name.getAttribute('placeholder')).toBe('Ex.: Entrada da noiva');

    await addMoment(user, 'Entrada da noiva', 'Luz da Manhã');
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }));

    expect(await screen.findByText('Rascunho salvo.')).toBeTruthy();
    const { draft } = await mock.client.setlists.get(eventId);
    expect(draft.items.map((item) => item.momentName)).toEqual(['Entrada da noiva']);
  });
});
