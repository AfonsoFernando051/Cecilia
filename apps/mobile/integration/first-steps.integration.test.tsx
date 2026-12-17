import { ptBR as t } from '@missa/i18n';
import { screen } from '@testing-library/react-native';
import { pickDate, pickTime } from '../src/test/pickers';
import { newPerson, openApp, pickSong, press, signUp, type } from './device';

const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

it.each(['group', 'personal'] as const)(
  'resumes the dismissed guide and saves a setlist in the %s space',
  async (path) => {
    const first = await openApp();
    await signUp(newPerson('Primeiros passos no celular'));
    await press(t.firstSteps[path]);
    await press(t.firstSteps.dismiss);
    await first.unmount();

    await openApp();
    await press(t.firstSteps.resume);
    if (path === 'group') {
      await press(t.firstSteps.openMinistry);
      await type(t.joining.ministryName, 'Grupo do guia');
      await press(t.joining.createMinistry);
    }
    await press(t.firstSteps.openEvent);
    await type(t.events.title, 'Ensaio do guia');
    await pickDate(t.events.date, nextWeek);
    await pickTime(t.events.time, '19:00');
    await type(t.events.location, 'Local de teste');
    await press(t.events.create);
    expect(await screen.findByRole('header', { name: 'Ensaio do guia' })).toBeTruthy();
    await press(t.common.back);
    await press(t.firstSteps.openSetlist);
    await press(t.setlist.addSongTo(t.moments.entrance));
    await pickSong('Caminho de Teste');
    await press(t.setlist.saveDraft);
    expect(await screen.findByText(t.setlist.saved)).toBeTruthy();
    await press(t.common.back);
    expect(await screen.findByText(t.firstSteps.done)).toBeTruthy();
  },
);
