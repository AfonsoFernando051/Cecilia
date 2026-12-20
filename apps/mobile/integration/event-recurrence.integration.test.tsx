import { localDateOf } from '@missa/domain';
import { ptBR as t } from '@missa/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { pickDate, pickTime } from '../src/test/pickers';
import {
  choose,
  chooseEventAction,
  newPerson,
  openApp,
  otherDevice,
  pickSong,
  press,
  setOnline,
  signUpWithMinistry,
  type,
} from './device';

const TITLE = 'Missa de todo dia';
const MINISTRY = 'Coral de todo dia';
const SONG = 'Caminho de Teste';
const ZONE = 'America/Sao_Paulo';
/** Como o leitor de tela lê a linha da cifra: acorde e trecho, em ordem. */
const LYRICS = /G, Letra fictícia de, D, teste/;
const dayFromNow = (days: number) =>
  localDateOf(new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(), ZONE);
const timeOf = (startsAt: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short', timeZone: ZONE }).format(
    new Date(startsAt),
  );

it('a mass repeated every day has one setlist and one copy per date (BR42, BR43)', async () => {
  const person = newPerson('Missa de todo dia');
  const app = await openApp();
  await signUpWithMinistry(person, MINISTRY);

  await press(t.events.create);
  await type(t.events.title, TITLE);
  await pickDate(t.events.date, dayFromNow(3));
  await pickTime(t.events.time, '19:00');
  await choose(t.events.recurrence.repeat, t.events.recurrence.daily(1));
  await type(t.events.location, 'Matriz de teste');
  await press(t.events.create);
  const everyDayAt = (time: string) => t.events.recurrence.at(t.events.recurrence.daily(1), time);
  expect(await screen.findByText(everyDayAt('19:00'))).toBeTruthy();

  // Publicado e baixado na primeira data.
  await press(t.setlist.addSongTo(t.moments.entrance));
  await pickSong(SONG);
  await press(t.setlist.saveDraft);
  await screen.findByText(t.setlist.saved);
  await press(t.setlist.publish);
  await press(t.setlist.publishConfirm);
  await screen.findByText(t.setlist.publishedRevision(1));
  await press(t.downloads.downloadForOffline);
  expect(await screen.findByText(/^Baixado · revisão 1/)).toBeTruthy();

  // Esta e as seguintes, desde a primeira: a data com repertório muda de hora e fica com ele.
  await chooseEventAction(t.events.recurrence.change);
  await screen.findByText(/^Vale a partir de/);
  await pickTime(t.events.time, '20:00');
  await press(t.events.recurrence.saveChange);
  expect(await screen.findByText(everyDayAt('20:00'))).toBeTruthy();
  expect(await screen.findByText(t.setlist.publishedRevision(1))).toBeTruthy();

  // Sem rede e com o app reaberto, só a data baixada abre no modo músico.
  await app.unmount();
  setOnline(false);
  const offline = await openApp();
  const copies = await screen.findAllByRole('button', {
    name: t.downloads.openMusicianOf(TITLE),
  });
  expect(copies).toHaveLength(1);
  await fireEvent.press(copies[0] as (typeof copies)[number]);
  expect(await screen.findByLabelText(LYRICS)).toBeTruthy();
  await offline.unmount();
  setOnline(true);

  const client = await otherDevice(person);
  const spaces = await client.ministries.listMine();
  const ministry = spaces.find((space) => space.ministry.name === MINISTRY);
  const [first, second, ...rest] = await client.events.list(ministry?.ministry.id ?? '');
  if (!first || !second) throw new Error('Faltaram ocorrências.');
  expect(rest.length).toBeGreaterThan(80);
  expect(first.recurrenceId).toBe(second.recurrenceId);
  expect([first, second].map(({ startsAt }) => timeOf(startsAt))).toEqual(['20:00', '20:00']);
  expect((await client.setlists.get(first.id)).published?.number).toBe(1);
  expect((await client.setlists.get(second.id)).published).toBeNull();
});
