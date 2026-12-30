import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { Screen } from '../../ui/screen';
import { SetlistSection } from './setlist-section';

const { ministries } = MOCK_IDS;

async function openRetreat(type: 'retreat' | 'wedding' = 'retreat') {
  let eventId = '';
  // O ID do evento só existe depois do `setup`; a tela o recebe por uma função.
  function Retreat() {
    return (
      <Screen title="Evento">
        <SetlistSection eventId={eventId} eventType={type} date="2027-01-08" />
      </Screen>
    );
  }
  const view = await renderApp(<Retreat />, {
    setup: async (mock) => {
      ({ id: eventId } = await mock.client.events.create({
        ministryId: ministries.parish,
        type,
        title: 'Retiro de exemplo',
        startsAt: '2027-01-08T22:00:00.000Z',
        endDate: type === 'retreat' ? '2027-01-10' : null,
        endTime: null,
        timezone: 'America/Sao_Paulo',
        location: 'Casa de retiros (fictícia)',
      }));
    },
  });
  await screen.findByLabelText('Nome do novo momento');
  return { ...view, eventId };
}

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));

async function choose(song: string) {
  await fireEvent.changeText(screen.getByLabelText('Buscar no catálogo'), song);
  await fireEvent.press(await screen.findByLabelText(`Escolher ${song}`));
  await waitFor(() => expect(screen.queryByLabelText('Buscar no catálogo')).toBeNull());
}

async function addMoment(name: string, song: string) {
  await fireEvent.changeText(screen.getByLabelText('Nome do novo momento'), name);
  await press('Escolher a primeira música');
  expect(screen.getByText(`Adicionar música: ${name}`)).toBeTruthy();
  await choose(song);
}

const songsOf = (moment: string) =>
  within(screen.getByTestId(`moment-${moment}`))
    .getAllByTestId('setlist-title')
    .map((node) => node.props.children);

const moments = () => screen.getAllByTestId('moment-title').map((node) => node.props.children);

describe('SetlistSection of a retreat', () => {
  it('has no mass moments to fill, only the ones the coordination creates', async () => {
    await openRetreat();

    expect(screen.getByText(/Crie o primeiro momento do retiro/)).toBeTruthy();
    expect(screen.queryByText('Momentos sem música')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Adicionar música' })).toBeNull();
    expect(button('Escolher a primeira música')).toBeDisabled();
  });

  it('puts several songs in one moment and saves them with its name', async () => {
    const { mock, eventId } = await openRetreat();

    await addMoment('Adoração', 'Presença');
    await press('Adicionar música em Adoração');
    await choose('Pão e Vinho');

    await waitFor(() => expect(songsOf('Adoração')).toEqual(['Presença', 'Pão e Vinho']));
    expect(screen.getByLabelText('Nome do novo momento').props.value).toBe('');
    expect(screen.queryByLabelText(/^Momento de/)).toBeNull();

    await press('Salvar rascunho');
    await screen.findByText('Rascunho salvo.');
    const { items } = (await mock.client.setlists.get(eventId)).draft;
    expect(items.map((item) => [item.momentName, item.moment])).toEqual([
      ['Adoração', null],
      ['Adoração', null],
    ]);
  });

  it('moves a song to another moment or to none (BR74)', async () => {
    await openRetreat();
    await addMoment('Acolhida', 'Presença');
    await addMoment('Envio', 'Envio');
    const change = async (to: string) => {
      await press('Mais ações de Presença');
      await press('Mudar momento de Presença');
      await fireEvent.press(await screen.findByRole('radio', { name: to }));
    };

    await change('Envio');
    expect(songsOf('Envio')).toEqual(['Envio', 'Presença']);

    await change('Sem momento');
    expect(songsOf('Sem momento')).toEqual(['Presença']);
  });

  it('reorders whole moments and renames one, refusing a name in use', async () => {
    await openRetreat();
    await addMoment('Acolhida', 'Presença');
    await addMoment('Envio', 'Envio');

    await press('Subir o momento Envio');
    expect(moments()).toEqual(['Envio', 'Acolhida']);

    await press('Renomear o momento Acolhida');
    await fireEvent.changeText(screen.getByLabelText('Novo nome de Acolhida'), 'envio');
    await press('Salvar nome');
    expect(screen.getByText('Já existe um momento com esse nome.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Novo nome de Acolhida'), 'Chegada');
    await press('Salvar nome');
    expect(moments()).toEqual(['Envio', 'Chegada']);
  });
});

describe('SetlistSection with moments still without songs (BR75)', () => {
  async function addEmpty(name: string) {
    await fireEvent.changeText(screen.getByLabelText('Nome do novo momento'), name);
    await press('Adicionar momento');
  }

  it('saves the structure before any song is chosen, but does not publish it', async () => {
    const { mock, eventId } = await openRetreat();

    await addEmpty('Acolhida');
    await addEmpty('Envio');

    expect(moments()).toEqual(['Acolhida', 'Envio']);
    expect(screen.getAllByText('Ainda sem música.')).toHaveLength(2);
    expect(screen.queryByText(/Crie o primeiro momento/)).toBeNull();
    expect(button('Publicar repertório')).toBeDisabled();
    await press('Salvar rascunho');
    await screen.findByText('Rascunho salvo.');
    expect((await mock.client.setlists.get(eventId)).draft).toEqual({
      items: [],
      moments: ['Acolhida', 'Envio'],
    });
  });

  it('refuses the name of a moment that already exists, even without songs', async () => {
    await openRetreat();
    await addEmpty('Envio');
    await addEmpty('envio');

    expect(screen.getByText('Já existe um momento com esse nome.')).toBeTruthy();
    expect(moments()).toEqual(['Envio']);
  });

  it('removes an empty moment at once and asks before removing one with songs', async () => {
    await openRetreat();
    await addMoment('Acolhida', 'Presença');
    await addEmpty('Envio');

    await press('Remover o momento Envio');
    expect(moments()).toEqual(['Acolhida']);

    await press('Remover o momento Acolhida');
    expect(screen.getByText(/tem 1 música\. O que fazer com ela/)).toBeTruthy();
    await press('Remover também a música');
    expect(screen.queryByTestId('moment-title')).toBeNull();
  });

  it('can keep the songs of a removed moment', async () => {
    await openRetreat();
    await addMoment('Acolhida', 'Presença');
    await addEmpty('Envio');

    await press('Remover o momento Acolhida');
    await press('Manter em "Sem momento"');

    expect(moments()).toEqual(['Envio', 'Sem momento']);
    expect(songsOf('Sem momento')).toEqual(['Presença']);
  });

  it('says which moments stay out when publishing', async () => {
    await openRetreat();
    await addMoment('Acolhida', 'Presença');
    await addEmpty('Envio');

    await press('Publicar repertório');

    expect(screen.getByText(/Sem música, não será publicado: Envio\./)).toBeTruthy();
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
    const { mock, eventId } = await openRetreat();
    await mock.client.momentTemplates.create(template);
    await mock.client.momentTemplates.create({
      ...template,
      type: 'wedding',
      name: 'De casamento',
    });

    await press('Começar com um template');
    expect(await screen.findByText('Acolhida · Envio')).toBeTruthy();
    expect(screen.queryByText('De casamento')).toBeNull();
    await press('Usar template Retiro curto');

    expect(moments()).toEqual(['Acolhida', 'Envio']);
    expect(screen.getByText(/Momentos do template no rascunho/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Começar com um template' })).toBeNull();
    expect((await mock.client.setlists.get(eventId)).draft).toEqual({ items: [] });
  });

  it('keeps the moments as a template, without the songs', async () => {
    const { mock } = await openRetreat();
    expect(screen.queryByRole('button', { name: 'Salvar momentos como template' })).toBeNull();
    await addMoment('Acolhida', 'Presença');

    await press('Salvar momentos como template');
    await fireEvent.changeText(screen.getByLabelText('Nome do template'), 'Do retiro');
    await press('Criar template');

    expect(await screen.findByText(/^Template salvo\./)).toBeTruthy();
    expect(await mock.client.momentTemplates.list()).toMatchObject([
      { type: 'retreat', name: 'Do retiro', moments: ['Acolhida'] },
    ]);
  });
});

describe('SetlistSection of a wedding (BR63)', () => {
  it('names the moments, with an example of the ceremony', async () => {
    await openRetreat('wedding');
    expect(screen.getByLabelText('Nome do novo momento').props.placeholder).toBe(
      'Ex.: Entrada da noiva',
    );

    await addMoment('Entrada da noiva', 'Luz da Manhã');

    expect(screen.getByTestId('moment-Entrada da noiva')).toBeTruthy();
  });
});
