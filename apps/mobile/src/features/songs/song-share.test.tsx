import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking, Platform, Share } from 'react-native';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const mockCopy = jest.fn();
jest.mock('../../providers/copy-text', () => ({ copyText: (text: string) => mockCopy(text) }));

const { songs } = MOCK_IDS;
const LINK = `https://cecilia.example/songs/${songs.morningLight}`;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function openSong(songId: string = songs.morningLight) {
  await renderApp(<SongScreen songId={songId} />);
  await screen.findByRole('button', { name: 'Copiar link da música' });
}

const restorers: (() => void)[] = [];

describe('sharing a library song', () => {
  const origin = process.env.EXPO_PUBLIC_INVITATION_ORIGIN;
  beforeEach(() => {
    process.env.EXPO_PUBLIC_INVITATION_ORIGIN = 'https://cecilia.example/api/v1';
    mockCopy.mockReset().mockResolvedValue(true);
  });
  afterEach(() => {
    process.env.EXPO_PUBLIC_INVITATION_ORIGIN = origin;
    for (const restore of restorers.splice(0)) restore();
  });

  it('shows the link to the song page and who can open it', async () => {
    await openSong();

    expect(screen.getByLabelText('Link da música').props.children).toBe(LINK);
    expect(
      screen.getByText('Quem abrir o link precisa entrar com uma conta na Cecília.'),
    ).toBeTruthy();
  });

  it('copies the complete link and confirms it', async () => {
    await openSong();

    press('Copiar link da música');

    expect(await screen.findByText('Link copiado.')).toBeTruthy();
    expect(mockCopy).toHaveBeenCalledWith(LINK);
  });

  it('opens the system share sheet with the title and the link', async () => {
    const shareSpy = jest.spyOn(Share, 'share');
    restorers.push(() => shareSpy.mockRestore());
    const share = shareSpy.mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    restorers.push(() => platform.restore());
    await openSong();

    press('Compartilhar link da música');

    await screen.findByLabelText('Link da música');
    const sent = share.mock.calls[0]?.[0] as { message: string };
    expect(sent.message).toContain('Veja a música “Luz da Manhã”, de ');
    expect(sent.message.endsWith(`\n${LINK}`)).toBe(true);
  });

  it('sends the link to WhatsApp', async () => {
    const openSpy = jest.spyOn(Linking, 'openURL');
    restorers.push(() => openSpy.mockRestore());
    const open = openSpy.mockResolvedValue(undefined);
    await openSong();

    press('WhatsApp');

    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    const text = new URL(String(open.mock.calls[0]?.[0])).searchParams.get('text');
    expect(text).toContain(LINK);
  });

  it('says so when the destination app cannot be opened', async () => {
    const openSpy = jest.spyOn(Linking, 'openURL');
    restorers.push(() => openSpy.mockRestore());
    openSpy.mockRejectedValue(new Error('no app'));
    await openSong();

    press('Telegram');

    expect(
      await screen.findByText('Não foi possível compartilhar. Você pode copiar o link.'),
    ).toBeTruthy();
  });

  it('is not offered while the song is still awaiting moderation', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);
    await screen.findByText('Em moderação');

    expect(screen.queryByLabelText('Link da música')).toBeNull();
  });
});
