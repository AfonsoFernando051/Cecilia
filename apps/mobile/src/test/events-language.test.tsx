import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { EventEditScreen } from '../features/events/event-edit-screen';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { EventsScreen } from '../features/events/events-screen';
import { MusicianScreen } from '../features/musician/musician-screen';
import { eventData } from './event-data';
import { renderApp, TEST_NOW } from './render-app';
import { screenTexts } from './screen-texts';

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

  it('an event with its repertoire, being cancelled', async () => {
    const app = await renderApp(<EventScreen eventId={events.sundayMass} />, { messages });
    await expectEverythingFromTheCatalog(app, text(/Salvar rascunho/));

    await press(/Cancelar evento/);

    await expectEverythingFromTheCatalog(app, text(/Confirmar cancelamento/));
  });

  it('choosing a song for a moment', async () => {
    const app = await renderApp(<EventScreen eventId={events.nextSundayMass} />, { messages });
    await press(/Adicionar em/);

    await expectEverythingFromTheCatalog(app, () =>
      expect(screen.getAllByRole('button', { name: /Escolher/ }).length).toBeGreaterThan(0),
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
    await fireEvent.changeText(await screen.findByLabelText(/momento/), 'Adoração');
    await press(/Escolher a primeira música/);
    await press(/Escolher (?!a primeira)/);
    await press(/Renomear o momento/);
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
    await press(/Baixar repertório/);

    await expectEverythingFromTheCatalog(app, text(/Vale até/));
  });

  it('musician mode, with the controls and without them', async () => {
    const app = await renderApp(<MusicianScreen eventId={events.sundayMass} />, { messages });
    await expectEverythingFromTheCatalog(app, text(/Modo ensaio/));

    await press(/Modo foco/);

    await expectEverythingFromTheCatalog(app, () =>
      screen.getByRole('button', { name: /Mostrar controles/ }),
    );
  });

  it('musician mode before the publication', async () => {
    const app = await renderApp(<MusicianScreen eventId={events.nextSundayMass} />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Nenhum repertório publicado/));
  });
});
