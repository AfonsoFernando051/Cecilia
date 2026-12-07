import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { pickDate } from '../../test/pickers';
import { renderApp } from '../../test/render-app';
import { EventEditScreen } from './event-edit-screen';
import { EventFormScreen } from './event-form-screen';

const PARISH_HALL = 'Salão paroquial (fictício)';
const local = () => screen.findByLabelText('Local');
const suggestion = (name: string) => screen.findByRole('button', { name: `Usar o local ${name}` });

async function typing(text: string) {
  const app = await renderApp(<EventFormScreen />);
  await fireEvent.changeText(await local(), text);
  return app;
}

describe('LocationField', () => {
  it('suggests the places the ministry already used, ignoring accents', async () => {
    await typing('salao');

    expect(await suggestion(PARISH_HALL)).toBeTruthy();
    expect(screen.getByText('1 local sugerido')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Usar o local Capela do bairro (fictícia)' }),
    ).toBeNull();
  });

  it('fills the field with the chosen suggestion and closes the list', async () => {
    await typing('salao');

    await fireEvent.press(await suggestion(PARISH_HALL));

    expect((await local()).props.value).toBe(PARISH_HALL);
    expect(screen.queryByRole('button', { name: /^Usar o local / })).toBeNull();
  });

  it('closes the list when moving on to another field', async () => {
    await typing('salao');
    await suggestion(PARISH_HALL);

    await fireEvent(await local(), 'blur');

    expect(screen.queryByRole('button', { name: /^Usar o local / })).toBeNull();
    expect((await local()).props.value).toBe('salao');
  });

  it('accepts a place that does not exist yet and records it with the event', async () => {
    const { mock } = await typing('Capela Santa Luzia');

    await fireEvent.changeText(screen.getByLabelText('Título'), 'Missa');
    await pickDate('Data', '2026-12-20');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar evento' }));

    await waitFor(async () =>
      expect(
        await mock.client.events.suggestLocations(MOCK_IDS.ministries.parish, 'santa'),
      ).toMatchObject([{ name: 'Capela Santa Luzia' }]),
    );
  });

  it('explains how to tell apart places with the same name', async () => {
    await renderApp(<EventFormScreen />);

    expect(await screen.findByText(/Salão paroquial — Santa Luzia/)).toBeTruthy();
  });

  it('says when the suggestions are unavailable and still accepts the text', async () => {
    const { mock } = await renderApp(<EventFormScreen />);
    const field = await local();

    mock.controls.set({ offline: true });
    await fireEvent.changeText(field, 'Matriz');

    expect(await screen.findByText(/Sugestões indisponíveis agora/)).toBeTruthy();
    expect((await local()).props.value).toBe('Matriz');
  });

  it('offers other places when editing the place of an event', async () => {
    await renderApp(<EventEditScreen eventId={MOCK_IDS.events.sundayMass} />);
    expect((await local()).props.value).toBe('Igreja matriz (fictícia)');
    expect(screen.queryByRole('button', { name: /^Usar o local / })).toBeNull();

    await fireEvent.changeText(await local(), 'cap');
    await fireEvent.press(await suggestion('Capela (fictícia)'));

    expect((await local()).props.value).toBe('Capela (fictícia)');
  });
});
