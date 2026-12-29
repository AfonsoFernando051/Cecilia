import { screen } from '@testing-library/react-native';
import { InvitationShare } from '../features/ministry/invitation-share';
import { ShareDestinations } from '../features/shared-setlists/share-destinations';
import { SongShare } from '../features/songs/song-share';
import { renderApp } from '../test/render-app';

const LINK = 'https://cecilia.example/convite';
const screens = [
  [
    'event and setlist',
    <ShareDestinations
      key="s"
      link={LINK}
      message="Venha"
      copyLabel="Copiar"
      shareLabel="Enviar"
    />,
  ],
  ['song', <SongShare key="m" songId="song-1" title="Luz" artist="Coro" />],
  ['ministry invitation', <InvitationShare key="i" code={'A'.repeat(32)} ministryName="Coro" />],
] as const;

describe('icons of the share destinations', () => {
  const origin = process.env.EXPO_PUBLIC_INVITATION_ORIGIN;
  beforeEach(() => {
    process.env.EXPO_PUBLIC_INVITATION_ORIGIN = 'https://cecilia.example';
  });
  afterEach(() => {
    process.env.EXPO_PUBLIC_INVITATION_ORIGIN = origin;
  });

  it.each(screens)('shows the icon beside the name when sharing: %s', async (_, element) => {
    await renderApp(element);

    expect(await screen.findByRole('button', { name: 'WhatsApp' })).toBeTruthy();
    for (const brand of ['whatsApp', 'telegram', 'instagram']) {
      expect(screen.getByTestId(`brand-${brand}`)).toBeTruthy();
    }
  });
});
