import { describe, expect, it } from 'vitest';
import { messageShareLinks } from './share-links';

describe('message share links', () => {
  it('puts the message and the full link in WhatsApp and Telegram', () => {
    const link = 'https://cecilia.example/songs/song-1';
    const share = messageShareLinks(link, 'Veja esta música');
    const whatsApp = new URL(share.whatsApp).searchParams.get('text');
    expect(whatsApp).toBe(`Veja esta música\n${link}`);
    expect(new URL(share.telegram).searchParams.get('url')).toBe(link);
    expect(new URL(share.telegram).searchParams.get('text')).toBe('Veja esta música');
  });
});
