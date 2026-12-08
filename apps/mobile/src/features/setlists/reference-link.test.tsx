import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { SPOTIFY, YOUTUBE } from '../../test/rehearsal-setlist';
import { renderApp } from '../../test/render-app';
import { SetlistSection } from './setlist-section';

const { events, users } = MOCK_IDS;
const ADD = 'Adicionar link de referência de Luz da Manhã';
const FIELD = 'Link de referência de Luz da Manhã';
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function editor(userId: string = users.ana) {
  const view = await renderApp(
    <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
    { userId },
  );
  await screen.findByText('Luz da Manhã');
  const link = async (url: string) => {
    await fireEvent.changeText(screen.getByLabelText(FIELD), url);
    await press('Usar link');
  };
  const save = async () => {
    await press('Salvar rascunho');
    await screen.findByText('Rascunho salvo.');
    return (await view.mock.client.setlists.get(events.sundayMass)).draft.items[0]?.referenceUrl;
  };
  return { ...view, link, save };
}

describe('reference link in the setlist editor', () => {
  it('adds, changes and removes the link of one item', async () => {
    const { link, save, mock } = await editor();

    await fireEvent.press(await screen.findByRole('button', { name: ADD }));
    await link(YOUTUBE);
    expect(screen.getByText('Referência: YouTube')).toBeTruthy();
    expect(await save()).toBe(YOUTUBE);
    const published = (await mock.client.setlists.get(events.sundayMass)).published;
    expect(published?.items[0]?.referenceUrl).toBeNull();

    await press('Alterar link de Luz da Manhã');
    expect(screen.getByLabelText(FIELD).props.value).toBe(YOUTUBE);
    await link(SPOTIFY);
    expect(await save()).toBe(SPOTIFY);

    await press('Remover link de Luz da Manhã');
    expect(screen.queryByText(/^Referência:/)).toBeNull();
    expect(await save()).toBeNull();
  });

  it('refuses a link from another service, saying what is accepted', async () => {
    const { link } = await editor();
    await fireEvent.press(await screen.findByRole('button', { name: ADD }));

    await link('https://example.test/video');

    expect(
      screen.getByText('Use um link https de vídeo do YouTube ou de faixa do Spotify.'),
    ).toBeTruthy();
    expect(screen.queryByText(/^Referência:/)).toBeNull();
  });

  it('is not offered to who cannot edit the setlist', async () => {
    await editor(users.bruno);

    expect(screen.queryByRole('button', { name: ADD })).toBeNull();
  });
});
