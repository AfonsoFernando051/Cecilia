import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { MinistryScreen } from '../features/ministry/ministry-screen';
import { ModerationCaseScreen } from '../features/moderation/moderation-case-screen';
import { ModerationScreen } from '../features/moderation/moderation-screen';
import { ministryData } from './ministry-data';
import { renderApp } from './render-app';
import { screenTexts } from './screen-texts';

const messages = pseudoMessages(ptBR);
const { songs, users } = MOCK_IDS;
const asModerator = { messages, userId: users.carla };

async function expectEverythingFromTheCatalog(
  { mock }: { mock: MockApiClient },
  ready: () => unknown,
  alsoData: readonly string[] = [],
) {
  await waitFor(ready);
  const data = [...(await ministryData(mock)), ...alsoData];
  expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), data)).toEqual([]);
}

const press = async (name: RegExp) =>
  fireEvent.press(
    (await screen.findAllByRole('button', { name }))[0] as Parameters<typeof fireEvent.press>[0],
  );
const text = (pattern: RegExp) => () => screen.getAllByText(pattern);

async function proposeAsAuthor(mock: MockApiClient) {
  await mock.controls.signInAs(users.ana);
  await mock.client.songs.proposeVersion(songs.morningLight, {
    chordPro: '[G]Proposta fictícia',
    originalKey: 'G',
  });
  await mock.controls.signInAs(users.carla);
}

describe('ministry screens in another language', () => {
  it('a ministry, managed by its coordination', async () => {
    const app = await renderApp(<MinistryScreen />, { messages });
    await press(/Gerar convite/);
    await screen.findByText(/Convite criado/);
    const code = String(screen.getByTestId('invitation-code').props.children);
    await expectEverythingFromTheCatalog(app, text(/Revogado/), [code]);

    await press(/Remover Bruno Lima/);

    await expectEverythingFromTheCatalog(app, text(/perde o acesso/), [code]);
  });

  it('a ministry seen by someone who does not manage it', async () => {
    const app = await renderApp(<MinistryScreen />, { messages, userId: users.bruno });

    await expectEverythingFromTheCatalog(app, text(/Somente a coordenação/));
  });
});

describe('moderation in another language', () => {
  it('the queue, with a decision already taken', async () => {
    const app = await renderApp(<ModerationScreen />, {
      ...asModerator,
      setup: (mock) => mock.client.moderation.dismissReports(songs.reported, 'Conferido'),
    });

    await expectEverythingFromTheCatalog(app, text(/Histórico/));
  });

  it('the area closed to people who do not moderate', async () => {
    const app = await renderApp(<ModerationScreen />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Área restrita/));
  });

  it('a new song, approved without the authorization', async () => {
    const app = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    await press(/Aprovar e publicar/);
    await fireEvent.changeText(screen.getByLabelText(/Link do YouTube/), 'abc');
    await press(/Salvar links/);

    await expectEverythingFromTheCatalog(app, () => {
      screen.getByText(/Informe quem autorizou/);
      screen.getByText(/link https de vídeo/);
    });
  });

  it('a new version of a published song, rejected without a reason', async () => {
    const app = await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: proposeAsAuthor,
    });
    await press(/Recusar/);

    await expectEverythingFromTheCatalog(app, text(/Informe o motivo/));
  });

  it('a reported song, up to taking it down', async () => {
    const app = await renderApp(<ModerationCaseScreen songId={songs.reported} />, asModerator);
    await press(/Salvar links/);
    await screen.findByText(/Links salvos/);
    await fireEvent.changeText(screen.getByLabelText(/Justificativa/), 'Conferido');
    await press(/Retirar do catálogo/);
    await expectEverythingFromTheCatalog(app, text(/Confirmar retirada/));

    await press(/Confirmar retirada/);

    await expectEverythingFromTheCatalog(app, text(/Música retirada/));
  });
});
