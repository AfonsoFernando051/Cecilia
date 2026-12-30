import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { DownloadsScreen } from '../features/downloads/downloads-screen';
import { EventEditScreen } from '../features/events/event-edit-screen';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { EventsScreen } from '../features/events/events-screen';
import { MusicianScreen } from '../features/musician/musician-screen';
import { eventData } from './event-data';
import { renderApp, TEST_NOW } from './render-app';
import { screenTexts } from './screen-texts';
import { publishSongsIn, signedInMock, weekendMass } from './weekend-mass';

const messages = pseudoMessages(ptBR);
const { events, ministries, users } = MOCK_IDS;

async function expectEverythingFromTheCatalog(
  { mock }: { mock: MockApiClient },
  ready: () => unknown,
) {
  await waitFor(ready);
  const data = await eventData(mock);
  expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), data)).toEqual([]);
}

const press = async (name: RegExp) =>
  fireEvent.press(
    (await screen.findAllByRole('button', { name }))[0] as Parameters<typeof fireEvent.press>[0],
  );
const text = (pattern: RegExp) => () => screen.getAllByText(pattern);

describe('event screens in another language', () => {
  it('the list of events', async () => {
    const app = await renderApp(<EventsScreen />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Ensaio geral/));
  });

  it('a new event, sent with everything missing', async () => {
    const app = await renderApp(<EventFormScreen />, { messages });
    await press(/Criar evento/);

    await expectEverythingFromTheCatalog(app, text(/Informe o título/));
  });

  it('a new event on several dates, with two of them missing (BR39)', async () => {
    const app = await renderApp(<EventFormScreen initialDate="2026-12-06" />, { messages });
    await screen.findByText(/Cor litúrgica/);
    await press(/Adicionar outra data/);
    await press(/Adicionar outra data/);
    await press(/Criar evento/);

    await expectEverythingFromTheCatalog(app, text(/3ª data/));
  });

  it('an event on several dates: its page, another date, the edition and the downloads', async () => {
    const mock = await signedInMock();
    const [saturday, sunday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    await mock.client.events.cancel(sunday.id);
    await mock.client.events.addDate(saturday.id, {
      startsAt: '2027-12-19T13:00:00.000Z',
      endDate: null,
      endTime: null,
    });
    const page = await renderApp(<EventScreen eventId={saturday.id} />, { messages, mock });
    await expectEverythingFromTheCatalog(page, text(/Datas deste evento/));

    await press(/Mais ações do evento/);
    await press(/Adicionar outra data/);
    await expectEverythingFromTheCatalog(page, text(/O evento se repete na nova data/));
    await page.unmount();

    const edition = await renderApp(<EventEditScreen eventId={saturday.id} />, { messages, mock });
    await expectEverythingFromTheCatalog(edition, text(/Este evento tem outras datas/));
    await edition.unmount();

    const downloads = await renderApp(<DownloadsScreen />, { messages, mock });
    await expectEverythingFromTheCatalog(downloads, text(/e mais 1 data/));
  });

  it('the calendar to pick a date', async () => {
    const app = await renderApp(<EventFormScreen />, { messages });
    await press(/Data⟧:/);

    await expectEverythingFromTheCatalog(app, () =>
      screen.getByRole('button', { name: /Mês anterior/ }),
    );
  });

  it('the hours to pick a time', async () => {
    const app = await renderApp(<EventFormScreen />, { messages });
    await press(/Horário⟧:/);

    await expectEverythingFromTheCatalog(app, text(/Minutos/));
  });

  it('a new mass with its liturgical day', async () => {
    const app = await renderApp(<EventFormScreen initialDate="2026-12-06" />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Cor litúrgica/));
  });

  it.each([events.sundayMass, events.cancelledMass])('editing %s', async (eventId) => {
    const app = await renderApp(<EventEditScreen eventId={eventId} />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Salvar alterações|Evento cancelado/));
  });

  it('an event with its repertoire, its menu and being cancelled', async () => {
    const app = await renderApp(<EventScreen eventId={events.sundayMass} />, { messages });
    await expectEverythingFromTheCatalog(app, text(/Salvar rascunho/));

    await press(/Mais ações do evento/);
    await expectEverythingFromTheCatalog(app, text(/Cancelar evento/));
    await press(/Cancelar evento/);

    await expectEverythingFromTheCatalog(app, text(/Confirmar cancelamento/));
  });

  it('choosing a song for a moment', async () => {
    const app = await renderApp(<EventScreen eventId={events.nextSundayMass} />, { messages });
    await press(/Adicionar música em/);

    await expectEverythingFromTheCatalog(app, () =>
      expect(screen.getAllByRole('button', { name: /Escolher/ }).length).toBeGreaterThan(0),
    );
  });

  it('the menu of a song in the repertoire, and its moments', async () => {
    const app = await renderApp(<EventScreen eventId={events.sundayMass} />, { messages });
    await press(/Mais ações de/);
    await expectEverythingFromTheCatalog(app, text(/Mudar momento/));

    await press(/Mudar momento/);
    await expectEverythingFromTheCatalog(app, () =>
      expect(screen.getAllByRole('radio').length).toBeGreaterThan(1),
    );
  });

  it('a retreat, from the first moment to the publication', async () => {
    const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
    await mock.controls.signInAs(users.ana);
    const { id } = await mock.client.events.create({
      ministryId: ministries.parish,
      type: 'retreat',
      title: 'Missa das 10h',
      startsAt: '2026-12-11T22:00:00.000Z',
      endDate: '2026-12-13',
      endTime: '16:00',
      timezone: 'America/Sao_Paulo',
      location: 'Capela (fictícia)',
    });
    const app = await renderApp(<EventScreen eventId={id} />, { messages, mock });
    const name = await screen.findByLabelText(/Nome do novo momento/);
    await fireEvent.changeText(name, 'Envio');
    await press(/Adicionar momento/);
    await expectEverythingFromTheCatalog(app, text(/Ainda sem música/));
    await fireEvent.changeText(name, 'Adoração');
    await press(/Escolher a primeira música/);
    await press(/Escolher (?!a primeira)/);
    await press(/Renomear o momento Adoração/);
    await fireEvent.changeText(screen.getByLabelText(/Novo nome/), '');
    await press(/Salvar nome/);
    await expectEverythingFromTheCatalog(app, text(/Informe o nome do momento/));

    await press(/Salvar rascunho/);
    await screen.findByText(/Rascunho salvo/);
    await press(/Publicar repertório/);

    await expectEverythingFromTheCatalog(app, text(/Cria a revisão/));
  });

  it('the published repertoire, downloaded', async () => {
    const app = await renderApp(<EventScreen eventId={events.sundayMass} />, {
      messages,
      userId: users.bruno,
    });
    await press(/Baixar para tocar/);

    await expectEverythingFromTheCatalog(app, text(/Vale até/));
  });

  it('musician mode, with the controls and without them', async () => {
    const app = await renderApp(<MusicianScreen eventId={events.sundayMass} />, { messages });
    await expectEverythingFromTheCatalog(app, text(/Lendo do servidor|Cópia baixada/));
    await press(/Ajustes de leitura/);
    await expectEverythingFromTheCatalog(app, text(/Modo ensaio/));

    await press(/Entrar no modo foco/);

    await expectEverythingFromTheCatalog(app, () =>
      screen.getByRole('button', { name: /Mostrar controles/ }),
    );
  });

  it('musician mode before the publication', async () => {
    const app = await renderApp(<MusicianScreen eventId={events.nextSundayMass} />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Nenhum repertório publicado/));
  });
});
