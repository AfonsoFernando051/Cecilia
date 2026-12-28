import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { linkPreview } from '../../../features/public-site/link-preview';
import { listAt, pageNumber, pathOf } from '../../../features/song-lists/list-address';
import { listTitle } from '../../../features/song-lists/list-title';
import { SongListPage } from '../../../features/song-lists/song-list-page';
import { publicSongs } from '../../../providers/public-songs';

interface ListRoute {
  readonly params: Promise<{ readonly list: string }>;
  readonly searchParams: Promise<{ readonly pagina?: string | string[] }>;
}

/** Os metadados e a página pedem a mesma lista: uma consulta por visita. */
const songsAt = cache(async (slug: string, pageText: string | undefined) => {
  const filter = listAt(slug);
  const page = pageNumber(pageText);
  if (!filter || !page) notFound();
  const songs = await publicSongs().songs(filter, page);
  if (page > 1 && songs.items.length === 0) notFound();
  return { filter, songs };
});

async function listOf({ params, searchParams }: ListRoute) {
  const [{ list }, { pagina }] = await Promise.all([params, searchParams]);
  return songsAt(list, Array.isArray(pagina) ? '' : pagina);
}

export async function generateMetadata(route: ListRoute): Promise<Metadata> {
  const { filter, songs } = await listOf(route);
  const title = listTitle(filter);
  const path = pathOf(filter, songs.page);
  return {
    title: songs.page > 1 ? `${title} (${songs.page})` : title,
    description: t.songLists.description(title),
    openGraph: linkPreview(path),
    alternates: { canonical: path },
    // Uma lista ainda vazia não diz nada a quem busca.
    ...(songs.total === 0 ? { robots: { index: false } } : {}),
  };
}

export default async function Page(route: ListRoute) {
  const { filter, songs } = await listOf(route);
  return <SongListPage filter={filter} songs={songs} />;
}
