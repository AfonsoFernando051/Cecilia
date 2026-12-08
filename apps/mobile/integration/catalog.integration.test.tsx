import { ptBR as t } from '@missa/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { fillAuthorization } from '../src/test/authorization';
import {
  newPerson,
  openApp,
  openTab,
  press,
  reopen,
  signIn,
  signOut,
  signUpWithMinistry,
  turnOn,
  type,
} from './device';

/** Conta de moderação criada pelo servidor de teste (backend/scripts/e2e-server.ts). */
const MODERATOR = { email: 'moderacao@example.test', password: 'senha-da-moderacao-e2e' };

const TITLE = `Cifra do celular ${Date.now()}`;

const searchLibrary = async () => {
  await openTab(t.navigation.library);
  await type(t.library.search, TITLE);
};

const openModeration = async () => {
  await openTab(t.navigation.profile);
  await press(t.navigation.moderation);
};

it('a submitted song is published by moderation, reported and taken down', async () => {
  const author = newPerson('Autora do celular');
  let app = await openApp();

  // A autora envia a cifra, com um link para ouvir.
  await signUpWithMinistry(author, 'Coral da autora');
  await openTab(t.navigation.library);
  await press(t.library.contribute);
  await type(t.editor.title, TITLE);
  await type(t.editor.artist, 'Autoria fictícia');
  await type(t.editor.chordPro, '[G]Letra fictícia de [D]moderação');
  await turnOn(t.moments.offertory);
  await type(t.editor.youtube, 'https://youtu.be/abcDEF12_-3');
  await turnOn(t.editor.shortDeclaration);
  await press(t.editor.submit);
  expect(await screen.findByText(t.editor.submitted)).toBeTruthy();

  // Quem não modera não vê a área.
  app = await reopen(app);
  await openTab(t.navigation.profile);
  await screen.findByRole('button', { name: t.account.signOut });
  expect(screen.queryByRole('button', { name: t.navigation.moderation })).toBeNull();
  await press(t.account.signOut);

  // A moderação aprova, registrando a autorização.
  await signIn(MODERATOR);
  await type(t.onboarding.ministryName, 'Coral da moderação');
  await press(t.onboarding.createMinistry);
  await screen.findByRole('button', { name: t.events.new });
  await openModeration();
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(TITLE) }));
  await screen.findByRole('button', { name: t.moderation.approve });
  await fillAuthorization();
  await press(t.moderation.approve);
  expect(await screen.findByText(t.moderation.approved)).toBeTruthy();
  app = await reopen(app);
  await signOut();

  // A autora encontra a música publicada, com o link, e denuncia.
  await signIn(author);
  await screen.findByRole('button', { name: t.events.new });
  await searchLibrary();
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(TITLE) }));
  expect(await screen.findByRole('button', { name: /no YouTube$/ })).toBeTruthy();
  await press(t.report.open);
  await type(t.report.reason, 'Letra com erro');
  await press(t.report.send);
  expect(await screen.findByText(t.report.sent)).toBeTruthy();
  app = await reopen(app);
  await signOut();

  // A moderação vê a denúncia e retira a música.
  await signIn(MODERATOR);
  await screen.findByRole('button', { name: t.events.new });
  await openModeration();
  await fireEvent.press(await screen.findByRole('button', { name: /Letra com erro/ }));
  await type(t.moderation.justification, 'Letra errada, retirada para correção');
  await press(t.moderation.takeDown);
  await press(t.moderation.confirmTakeDown);
  expect(await screen.findByText(t.moderation.takenDown)).toBeTruthy();
  await reopen(app);
  await signOut();

  // Ela some do catálogo.
  await signIn(author);
  await screen.findByRole('button', { name: t.events.new });
  await searchLibrary();
  expect(await screen.findByText(t.library.noneTitle)).toBeTruthy();
});
