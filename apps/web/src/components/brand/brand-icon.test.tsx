import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SongShare } from '../../features/catalog/song-share';
import { InvitationShare } from '../../features/ministries/invitation-share';
import { ShareDestinations } from '../../features/shared-setlists/share-destinations';
import { renderApp } from '../../test/render-app';

const LINK = 'https://cecilia.example/convite';
const screens = [
  [
    'event and setlist',
    <ShareDestinations key="s" link={LINK} message="Venha" copyLabel="Copiar" />,
  ],
  ['song', <SongShare key="m" songId="song-1" title="Luz" artist="Coro" />],
  ['ministry invitation', <InvitationShare key="i" code={'A'.repeat(32)} ministryName="Coro" />],
] as const;

describe('icons of the share destinations', () => {
  it.each(screens)('shows the icon beside the name when sharing: %s', async (_, element) => {
    await renderApp(element);

    for (const name of ['WhatsApp', 'Telegram', 'Copiar mensagem e abrir Instagram']) {
      const icon = (await screen.findByRole('link', { name })).querySelector('svg');
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
