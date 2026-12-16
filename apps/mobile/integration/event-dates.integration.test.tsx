import { seriesIdOf } from '@missa/domain';
import { ptBR as t } from '@missa/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { pickDate, pickTime } from '../src/test/pickers';
import {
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

const TITLE = 'Missa do fim de semana';
const SONG = 'Caminho de Teste';
/** Como o leitor de tela lê a linha da cifra: acorde e trecho, em ordem. */
const LYRICS = /G, Letra fictícia de, D, teste/;
const dayFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

it('a mass on two dates has one setlist and one copy on the phone (BR39)', async () => {
  const person = newPerson('Missa em duas datas');
  const second = t.events.dates.ordinal(2);
  const app = await openApp();
  await signUpWithMinistry(person, 'Coral do fim de semana');

  // A missa de um dia à noite é a mesma do dia seguinte de manhã.
  await press(t.events.create);
  await type(t.events.title, TITLE);
  await pickDate(t.events.date, dayFromNow(5));
  await pickTime(t.events.time, '19:00');
  await press(t.events.dates.add);
  await pickDate(`${second}, ${t.events.date}`, dayFromNow(6));
  await pickTime(`${second}, ${t.events.time}`, '10:00');
  await type(t.events.location, 'Matriz de teste');
  await press(t.events.create);

  // Publicado na primeira data, o repertório já está na segunda.
  await press(t.setlist.addSongTo(t.moments.entrance));
  await pickSong(SONG);
  await press(t.setlist.saveDraft);
  await screen.findByText(t.setlist.saved);
  await press(t.setlist.publish);
  await press(t.setlist.publishConfirm);
  await screen.findByText(t.setlist.publishedRevision(1));
  await press(/, 10:00, Missa$/);
  await screen.findByRole('button', { name: /, 10:00, Missa$/, selected: true });
  expect(await screen.findByText(t.setlist.publishedRevision(1))).toBeTruthy();
  expect(screen.getByText(SONG)).toBeTruthy();

  // Mais uma data, a partir da segunda.
  await chooseEventAction(t.events.dates.add);
  await pickDate(t.events.date, dayFromNow(13));
  await press(t.events.dates.confirmAdd);
  expect(await screen.findByText(t.events.dates.added)).toBeTruthy();

  // Sem rede e com o app reaberto, a cópia do evento é uma só e abre no modo músico.
  await press(t.downloads.downloadForOffline);
  expect(await screen.findByText(/^Baixado · revisão 1/)).toBeTruthy();
  await app.unmount();
  setOnline(false);
  const offline = await openApp();
  await fireEvent.press(
    await screen.findByRole('button', { name: t.downloads.openMusicianOf(TITLE) }),
  );
  expect(await screen.findByLabelText(LYRICS)).toBeTruthy();
  await offline.unmount();
  setOnline(true);

  const client = await otherDevice(person);
  const spaces = await client.ministries.listMine();
  const ministry = spaces.find((space) => space.ministry.name === 'Coral do fim de semana');
  const events = await client.events.list(ministry?.ministry.id ?? '');
  expect(events.map((event) => event.title)).toEqual([TITLE, TITLE, TITLE]);
  expect(new Set(events.map(seriesIdOf)).size).toBe(1);
});
