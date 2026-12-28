import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { linkPreview } from '../../features/public-site/link-preview';
import { LISTS_PATH } from '../../features/song-lists/list-address';
import { SongListIndex } from '../../features/song-lists/song-list-index';
import { publicSongs } from '../../providers/public-songs';

export const metadata: Metadata = {
  title: t.songLists.searchTitle,
  description: t.songLists.intro,
  openGraph: linkPreview(LISTS_PATH),
  alternates: { canonical: LISTS_PATH },
};

export default async function Page() {
  return <SongListIndex lists={await publicSongs().lists()} />;
}
