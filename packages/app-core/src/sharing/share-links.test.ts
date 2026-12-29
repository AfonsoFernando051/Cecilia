import { describe, expect, it } from 'vitest';
import { shareBrands } from './share-brands';
import { messageShareLinks, messageWithLink } from './share-links';

describe('message share links', () => {
  it('puts the link on its own line after the message, to be pasted anywhere', () => {
    expect(messageWithLink('https://cecilia.example/x', 'Veja')).toBe(
      'Veja\nhttps://cecilia.example/x',
    );
  });

  it('puts the message and the full link in WhatsApp and Telegram', () => {
    const link = 'https://cecilia.example/songs/song-1';
    const share = messageShareLinks(link, 'Veja esta música');
    const whatsApp = new URL(share.whatsApp).searchParams.get('text');
    expect(whatsApp).toBe(`Veja esta música\n${link}`);
    expect(new URL(share.telegram).searchParams.get('url')).toBe(link);
    expect(new URL(share.telegram).searchParams.get('text')).toBe('Veja esta música');
  });
});

describe('share brands', () => {
  it.each(['whatsApp', 'telegram', 'instagram', 'facebook'] as const)(
    'has the icon and the color of %s',
    (brand) => {
      expect(shareBrands[brand].path).toMatch(/^M[\d.]/);
      expect(shareBrands[brand].color).toMatch(/^#[0-9A-F]{6}$/);
    },
  );
});
