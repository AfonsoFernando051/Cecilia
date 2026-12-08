import { ptBR as t } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pickDate, pickTime } from '../src/test/pickers';
import {
  choose,
  newPerson,
  openApp,
  openTab,
  otherDevice,
  pickSong,
  press,
  setOnline,
  signOut,
  signUp,
  type,
} from './device';

const inAWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const SONG = 'Caminho de Teste';
/** Como o leitor de tela lê a linha da cifra: acorde e trecho, em ordem. */
const LYRICS = /G, Letra fictícia de, D, teste/;

it('a published setlist reaches a musician, plays offline and leaves with the access', async () => {
  const coordinator = newPerson('Coordenação do celular');
  const musician = newPerson('Músico do celular');
  const first = await openApp();

  // A coordenação cria o ministério e o evento.
  await signUp(coordinator);
  await type(t.onboarding.ministryName, 'Ministério da integração');
  await press(t.onboarding.createMinistry);
  await press(t.events.new);
  await type(t.events.title, 'Missa da integração');
  await pickDate(t.events.date, inAWeek);
  await pickTime(t.events.time, '19:00');
  await type(t.events.location, 'Matriz de teste');
  await press(t.events.create);

  // Monta o repertório com uma música do catálogo, salva e publica.
  await press(t.setlist.addIn(t.moments.entrance));
  await pickSong(SONG);
  await press(t.setlist.saveDraft);
  expect(await screen.findByText(t.setlist.saved)).toBeTruthy();
  await press(t.setlist.publish);
  await press(t.setlist.publishConfirm);
  expect(await screen.findByText(t.setlist.publishedRevision(1))).toBeTruthy();

  // Convida quem vai tocar.
  await press(t.common.back);
  await openTab(t.navigation.ministry);
  await choose(t.ministries.invitations.role, t.server.musicianRole);
  await press(t.ministries.invitations.create);
  const code = String((await screen.findByTestId('invitation-code')).props.children);
  await signOut();

  // O músico entra pelo convite, vê a publicação sem poder editar e baixa.
  await signUp(musician);
  await type(t.onboarding.invitationCode, code);
  await press(t.onboarding.joinMinistry);
  await fireEvent.press(await screen.findByLabelText(/^Missa da integração,/));
  expect(await screen.findByText(SONG)).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.events.edit })).toBeNull();
  expect(screen.queryByRole('button', { name: t.setlist.publish })).toBeNull();
  await press(t.downloads.download);
  expect(await screen.findByText(/^Baixado · revisão 1/)).toBeTruthy();

  // Sem rede e com o app reaberto, a cópia abre no modo músico.
  await first.unmount();
  setOnline(false);
  const offline = await openApp();
  await press(t.downloads.openMusicianOf('Missa da integração'));
  expect(await screen.findByLabelText(LYRICS)).toBeTruthy();
  await offline.unmount();

  // A coordenação remove o músico em outro aparelho; ao reconectar, a cópia é apagada.
  setOnline(true);
  const api = (await otherDevice(coordinator)).ministries;
  const [ministry] = await api.listMine();
  const ministryId = ministry?.ministry.id ?? '';
  const detail = await api.get(ministryId);
  const member = detail.members.find((item) => item.displayName === musician.name);
  await api.applyChange(ministryId, { kind: 'revoke-member', memberId: member?.id ?? '' });

  const back = await openApp();
  expect(
    await screen.findByText(t.downloads.accessRevokedNotice('Missa da integração')),
  ).toBeTruthy();
  await back.unmount();

  setOnline(false);
  await openApp();
  await waitFor(() => expect(screen.getByText(t.downloads.noCopiesTitle)).toBeTruthy());
});
