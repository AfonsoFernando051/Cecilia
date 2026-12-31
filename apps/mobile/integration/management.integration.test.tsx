import { ptBR as t } from '@missa/i18n';
import { Alert } from 'react-native';
import { shareFile } from '../src/providers/share-file';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pickDate, pickTime } from '../src/test/pickers';
import {
  chooseMinistry,
  chooseEventAction,
  choose,
  newPerson,
  openApp,
  openTab,
  otherDevice,
  pickSong,
  press,
  reopen,
  signOut,
  signUp,
  signUpWithMinistry,
  turnOn,
  type,
  joinMinistry,
} from './device';

jest.mock('../src/providers/share-file', () => ({
  shareFile: jest.fn(async () => {}),
}));

const dayFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

// O único evento é o destaque do Início.
const openRetreat = () => press(t.home.openEventNamed('Retiro do celular'));

it('prepares a retreat with its own moments, plays it, edits it and cancels it', async () => {
  const person = newPerson('Retiro do celular');
  let app = await openApp();
  await signUpWithMinistry(person, 'Coral do retiro');

  await press(t.events.create);
  await choose(t.events.type, t.eventTypes.retreat);
  await type(t.events.title, 'Retiro do celular');
  await pickDate(t.events.startDate, dayFromNow(10));
  await pickTime(t.events.startTime, '10:00');
  await pickDate(t.events.endDate, dayFromNow(12));
  await pickTime(t.events.endTime, '16:00');
  await type(t.events.location, 'Casa de retiros fictícia');
  await press(t.events.create);

  // Dois momentos com nome próprio: o segundo sobe e muda de nome.
  await type(t.setlist.newMomentName, 'Adoração');
  await press(t.setlist.chooseFirstSong);
  await pickSong('Caminho de Teste');
  await press(t.setlist.addSongTo('Adoração'));
  await pickSong('Comunhão de Teste');
  await type(t.setlist.newMomentName, 'Envio');
  await press(t.setlist.chooseFirstSong);
  await pickSong('Caminho de Teste');
  await press(t.setlist.moveMomentUp('Envio'));
  await press(t.setlist.renameMoment('Envio'));
  await type(t.setlist.newNameOf('Envio'), 'Acolhida');
  await press(t.setlist.saveName);
  await press(t.setlist.publish);
  await press(t.setlist.publishConfirm);
  expect(await screen.findByText(t.setlist.published)).toBeTruthy();

  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  try {
    // Um só botão "Exportar": a fonte na folha, depois o arquivo e o conteúdo (ADR-045).
    await press(t.setlist.export);
    await press(t.setlist.exportPublished);
    const answer = async (title: string, option: string) => {
      expect(alert).toHaveBeenLastCalledWith(title, undefined, expect.any(Array));
      const chosen = alert.mock.lastCall?.[2]?.find(({ text }) => text === option);
      expect(chosen?.onPress).toBeDefined();
      await act(() => chosen?.onPress?.());
    };
    await answer(t.setlist.exportFile, t.setlist.exportSlides);
    expect(shareFile).not.toHaveBeenCalled();
    await answer(t.setlist.exportContent(t.setlist.exportSlides), t.setlist.exportLyricsOnly);
    await waitFor(() =>
      expect(shareFile).toHaveBeenCalledWith(
        expect.any(ArrayBuffer),
        expect.stringMatching(/ - \d{2}-\d{2}-\d{4} - Somente letra\.pptx$/),
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      ),
    );
  } finally {
    alert.mockRestore();
  }

  // Reaberto, o que veio do servidor toca na ordem montada.
  app = await reopen(app);
  await chooseMinistry('Coral do retiro');
  await openRetreat();
  await press(t.events.openMusician);
  expect(await screen.findByText(t.musician.position(1, 3))).toBeTruthy();
  expect(screen.getByText(/Acolhida/)).toBeTruthy();
  await press(t.musician.next);
  expect(await screen.findByText(/Adoração/)).toBeTruthy();

  await reopen(app);
  await chooseMinistry('Coral do retiro');
  await openRetreat();
  await press(t.events.edit);
  await type(t.events.location, 'Sítio fictício');
  await press(t.events.saveChanges);
  expect(await screen.findByText('Sítio fictício')).toBeTruthy();
  await chooseEventAction(t.events.cancel);
  await press(t.events.confirmCancel);
  expect(await screen.findByText(t.eventStatuses.cancelled)).toBeTruthy();
});

it('a permission given to a role reaches who has it, and the calendar is computed', async () => {
  const coordinator = newPerson('Coordena permissões');
  const musician = newPerson('Ganha permissão');
  const app = await openApp();
  await signUpWithMinistry(coordinator, 'Coral das permissões');

  const api = (await otherDevice(coordinator)).ministries;
  const [mine] = await api.listMine();
  const ministryId = mine?.ministry.id ?? '';
  const role = (await api.get(ministryId)).roles.find((r) => r.name === t.server.musicianRole);
  const { code } = await api.createInvitation(ministryId, role?.id ?? '');

  await openTab(t.navigation.ministry);
  await turnOn(t.ministries.roleCapability(t.server.musicianRole, t.capabilities.manage_events));
  await waitFor(async () =>
    expect((await api.get(ministryId)).roles.find((r) => r.id === role?.id)?.capabilities).toEqual([
      'manage_events',
    ]),
  );
  await signOut();

  await signUp(musician);
  await joinMinistry(code);
  expect(await screen.findByRole('button', { name: t.events.create })).toBeTruthy();

  await fireEvent.press(await screen.findByRole('link', { name: t.calendar.title }));
  expect(await screen.findAllByText(new RegExp(t.unreviewedCalendar.summary))).not.toHaveLength(0);
  await app.unmount();
});
