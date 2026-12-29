import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs } = MOCK_IDS;

describe('sharing a library song', () => {
  it('shows the link to the song page on a published song', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const field = await screen.findByLabelText('Link da música');
    expect((field as HTMLInputElement).value).toBe(
      `${window.location.origin}/songs/${songs.morningLight}`,
    );
    expect(
      screen.getByText('Quem abrir o link precisa entrar com uma conta na Cecília.'),
    ).toBeTruthy();
  });

  it('copies the complete link and confirms it', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await renderApp(<SongScreen songId={songs.morningLight} />);

    await user.click(await screen.findByRole('button', { name: 'Copiar link da música' }));

    expect(write).toHaveBeenCalledWith(`${window.location.origin}/songs/${songs.morningLight}`);
    expect(await screen.findByText('Link copiado.')).toBeTruthy();
  });

  it('offers WhatsApp and Telegram with the song title and link', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const whatsApp = (await screen.findByRole('link', { name: 'WhatsApp' })) as HTMLAnchorElement;
    const text = new URL(whatsApp.href).searchParams.get('text');
    expect(text).toContain('Veja a música “Luz da Manhã”, de ');
    expect(text).toContain(`/songs/${songs.morningLight}`);
    const telegram = screen.getByRole('link', { name: 'Telegram' }) as HTMLAnchorElement;
    expect(new URL(telegram.href).searchParams.get('url')).toContain(
      `/songs/${songs.morningLight}`,
    );
  });

  it('copies the message with the link to paste on Instagram', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    await renderApp(<SongScreen songId={songs.morningLight} />);

    await user.click(await screen.findByRole('link', { name: /abrir Instagram/ }));

    const copied = write.mock.calls.at(-1)?.[0];
    expect(copied).toContain('Veja a música “Luz da Manhã”');
    expect(copied).toContain(`/songs/${songs.morningLight}`);
    expect(await screen.findByText('Cole a mensagem na conversa do Instagram.')).toBeTruthy();
  });

  it('says so when the clipboard refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'));
    await renderApp(<SongScreen songId={songs.morningLight} />);

    await user.click(await screen.findByRole('button', { name: 'Copiar link da música' }));

    expect(await screen.findByText('Selecione o link para copiá-lo.')).toBeTruthy();
  });

  it('is not offered while the song is still awaiting moderation', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByLabelText('Link da música')).toBeNull();
  });
});
