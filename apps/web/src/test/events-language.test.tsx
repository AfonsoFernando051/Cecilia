import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DownloadsScreen } from '../features/downloads/downloads-screen';
import { EventEditScreen } from '../features/events/event-edit-screen';
import { EventFormScreen } from '../features/events/event-form-screen';
import { EventScreen } from '../features/events/event-screen';
import { EventsScreen } from '../features/events/events-screen';
import { MusicianScreen } from '../features/musician-mode/musician-screen';
import { eventData } from './event-data';
import { renderApp, TEST_NOW, type AppRender } from './render-app';
import { screenTexts } from './screen-texts';
import { publishSongsIn, signedInMock, weekendMass } from './weekend-mass';

const messages = pseudoMessages(ptBR);
const { events, ministries, users } = MOCK_IDS;

async function expectEverythingFromTheCatalog({ mock }: AppRender, ready: () => unknown) {
  await waitFor(ready);
  const data = await eventData(mock);
  expect(textsOutsideTheCatalog(screenTexts(), data)).toEqual([]);
}

const button = (name: RegExp) => screen.findByRole('button', { name });
const firstButton = async (name: RegExp) =>
  (await screen.findAllByRole('button', { name }))[0] as HTMLElement;
const text = (pattern: RegExp) => () => screen.getAllByText(pattern);

async function retreat(mock: MockApiClient) {
  return mock.client.events.create({
    ministryId: ministries.parish,
    type: 'retreat',
    title: 'Missa das 10h',
    startsAt: '2026-12-11T22:00:00.000Z',
    endDate: '2026-12-13',
    endTime: '16:00',
    timezone: 'America/Sao_Paulo',
    location: 'Capela (fictícia)',
  });
}

describe('event screens in another language', () => {
  it('the list of events', async () => {
    const app = await renderApp(<EventsScreen />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Ensaio geral/));
  });

  it('the list without events of a type', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventsScreen />, { messages });
    await user.selectOptions(await screen.findByRole('combobox'), 'retreat');

    await expectEverythingFromTheCatalog(app, text(/Nenhum evento do tipo/));
  });

  it('a new retreat, sent with everything missing', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventFormScreen />, { messages });
    await user.selectOptions((await screen.findAllByRole('combobox'))[0] as HTMLElement, 'retreat');
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await expectEverythingFromTheCatalog(app, text(/Informe o título/));
  });

  it('a new mass with its liturgical day and the used places', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventFormScreen initialDate="2026-12-06" />, { messages });
    await user.click(await screen.findByRole('combobox', { name: /Local/ }));

    await expectEverythingFromTheCatalog(app, () => {
      screen.getByRole('listbox');
      screen.getByText(/Cor litúrgica/);
    });
  });

  it.each([events.sundayMass, events.cancelledMass])('editing %s', async (eventId) => {
    const app = await renderApp(<EventEditScreen eventId={eventId} />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Salvar alterações|Evento cancelado/));
  });

  it('a new event on several dates, with one missing and one repeated (BR39)', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventFormScreen initialDate="2026-12-06" />, { messages });
    await user.click(await button(/Adicionar outra data/));
    await user.click(await button(/Adicionar outra data/));
    const days = document.querySelectorAll<HTMLInputElement>('fieldset input[type="date"]');
    fireEvent.change(days[0] as HTMLInputElement, { target: { value: '2026-12-06' } });
    fireEvent.submit(document.querySelector('form') as HTMLFormElement);

    await expectEverythingFromTheCatalog(app, text(/já tem uma data neste dia/));
  });

  it('an event on several dates: its page, another date, the edition and the downloads', async () => {
    const user = userEvent.setup();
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

    await user.click(await button(/Mais ações do evento/));
    await user.click(await button(/Adicionar outra data/));
    await expectEverythingFromTheCatalog(page, () => screen.getByRole('dialog'));
    page.unmount();

    const edition = await renderApp(<EventEditScreen eventId={saturday.id} />, { messages, mock });
    await expectEverythingFromTheCatalog(edition, text(/Este evento tem outras datas/));
    edition.unmount();

    const downloads = await renderApp(<DownloadsScreen />, { messages, mock });
    await expectEverythingFromTheCatalog(downloads, text(/e mais 1 data/));
  });

  it('leaving unsaved changes to the repertoire for another date', async () => {
    const user = userEvent.setup();
    const mock = await signedInMock();
    const [saturday] = await weekendMass(mock);
    await publishSongsIn(mock, saturday);
    const app = await renderApp(<EventScreen eventId={saturday.id} />, { messages, mock });
    await user.selectOptions(await screen.findByLabelText(/Tom de Luz da Manhã/), 'A');
    await user.click(screen.getByRole('link', { name: /20 de dezembro/ }));

    await expectEverythingFromTheCatalog(app, text(/Trocar de data sem salvar/));
  });

  it('an event with its repertoire, being cancelled', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventScreen eventId={events.sundayMass} />, { messages });
    await expectEverythingFromTheCatalog(app, text(/Salvar rascunho/));

    await user.click(await button(/Mais ações do evento/));
    await user.click(await button(/Cancelar evento/));

    await expectEverythingFromTheCatalog(app, () => screen.getByRole('dialog'));
  });

  it('choosing a song for a moment', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventScreen eventId={events.nextSundayMass} />, { messages });
    await user.click(await firstButton(/Adicionar música em/));

    await expectEverythingFromTheCatalog(app, () => {
      const dialog = within(screen.getByRole('dialog'));
      expect(dialog.getAllByRole('button', { name: /Escolher/ }).length).toBeGreaterThan(0);
    });
  });

  it('a retreat, from the first moment to the publication', async () => {
    const user = userEvent.setup();
    // O retiro é criado antes, num servidor próprio, que a tela então usa.
    const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
    await mock.controls.signInAs(users.ana);
    const { id } = await retreat(mock);
    const screenOfRetreat = await renderApp(<EventScreen eventId={id} />, { messages, mock });
    await user.type(await screen.findByRole('textbox', { name: /momento/ }), 'Adoração');
    await user.click(await button(/Escolher a primeira música/));
    const choices = await within(screen.getByRole('dialog')).findAllByRole('button', {
      name: /Escolher (?!a primeira)/,
    });
    await user.click(choices[0] as HTMLElement);
    await user.click(await button(/Renomear o momento/));
    await user.clear(screen.getByRole('textbox', { name: /Novo nome/ }));
    await user.click(await button(/Salvar nome/));
    await expectEverythingFromTheCatalog(screenOfRetreat, text(/Informe o nome do momento/));

    await user.click(await button(/Salvar rascunho/));
    await screen.findByText(/Rascunho salvo/);
    await user.click(await button(/Publicar repertório/));

    await expectEverythingFromTheCatalog(screenOfRetreat, () => screen.getByRole('dialog'));
  });

  it('the published repertoire, downloaded', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<EventScreen eventId={events.sundayMass} />, {
      messages,
      userId: users.bruno,
    });
    await user.click(await button(/Baixar para tocar sem internet/));

    await expectEverythingFromTheCatalog(app, () => screen.getByText(/Vale até/));
  });

  it('musician mode, with the controls and without them', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<MusicianScreen eventId={events.sundayMass} />, { messages });
    await expectEverythingFromTheCatalog(app, text(/Modo foco/));
    await user.click(await button(/Ajustes de leitura/));
    await expectEverythingFromTheCatalog(app, text(/Modo ensaio/));

    await user.click(await button(/Modo foco/));

    await expectEverythingFromTheCatalog(app, text(/Mostrar controles/));
  });

  it('musician mode before the publication', async () => {
    const app = await renderApp(<MusicianScreen eventId={events.nextSundayMass} />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Nenhum repertório publicado/));
  });
});
