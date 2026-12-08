import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MinistriesScreen } from '../features/ministries/ministries-screen';
import { MinistryScreen } from '../features/ministries/ministry-screen';
import { ModerationCaseScreen } from '../features/moderation/moderation-case-screen';
import { ModerationScreen } from '../features/moderation/moderation-screen';
import { ministryData } from './ministry-data';
import { renderApp, type AppRender } from './render-app';
import { screenTexts } from './screen-texts';

const messages = pseudoMessages(ptBR);
const { ministries, songs, users } = MOCK_IDS;
const asModerator = { messages, userId: users.carla };

async function expectEverythingFromTheCatalog(
  { mock }: AppRender,
  ready: () => unknown,
  alsoData: readonly string[] = [],
) {
  await waitFor(ready);
  const data = [...(await ministryData(mock)), ...alsoData];
  expect(textsOutsideTheCatalog(screenTexts(), data)).toEqual([]);
}

const button = (name: RegExp) => screen.findByRole('button', { name });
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
  it('my ministries', async () => {
    const app = await renderApp(<MinistriesScreen />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Exemplo/));
  });

  it('a ministry, managed by its coordination', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<MinistryScreen ministryId={ministries.parish} />, { messages });
    await user.click(await button(/Gerar convite/));
    await screen.findByText(/Convite criado/);
    const code = document.querySelector('code')?.textContent ?? '';
    await expectEverythingFromTheCatalog(app, text(/Revogado/), [code]);

    await user.click(await button(/Remover Bruno Lima/));

    await expectEverythingFromTheCatalog(app, () => screen.getByRole('dialog'), [code]);
  });

  it('a ministry seen by someone who does not manage it', async () => {
    const app = await renderApp(<MinistryScreen ministryId={ministries.parish} />, {
      messages,
      userId: users.bruno,
    });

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
    const user = userEvent.setup();
    const app = await renderApp(<ModerationCaseScreen songId={songs.pending} />, asModerator);
    await user.click(await button(/Aprovar e publicar/));
    await user.type(screen.getByRole('textbox', { name: /Link do YouTube/ }), 'abc');
    await user.click(await button(/Salvar links/));

    await expectEverythingFromTheCatalog(app, () => {
      screen.getByText(/Informe quem autorizou/);
      const link = screen.getByRole('textbox', { name: /Link do YouTube/ });
      expect(link.getAttribute('aria-invalid')).toBe('true');
    });
  });

  it('a new version of a published song, rejected without a reason', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<ModerationCaseScreen songId={songs.morningLight} />, {
      ...asModerator,
      setup: proposeAsAuthor,
    });
    await user.click(await button(/Recusar/));

    await expectEverythingFromTheCatalog(app, text(/Informe o motivo/));
  });

  it('a reported song, up to taking it down', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<ModerationCaseScreen songId={songs.reported} />, asModerator);
    await user.click(await button(/Salvar links/));
    await screen.findByText(/Links salvos/);
    await user.type(screen.getByRole('textbox', { name: /Justificativa/ }), 'Conferido');
    await user.click(await button(/Retirar do catálogo/));
    const dialog = await screen.findByRole('dialog');
    await expectEverythingFromTheCatalog(app, text(/Confirmar retirada/));

    await user.click(within(dialog).getByRole('button', { name: /Confirmar retirada/ }));

    await expectEverythingFromTheCatalog(app, text(/Música retirada/));
  });
});
