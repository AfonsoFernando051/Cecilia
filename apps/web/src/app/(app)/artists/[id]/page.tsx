import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ArtistScreen } from '../../../../features/catalog/artist-screen';

export const metadata: Metadata = { title: t.artist.title };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ArtistScreen artistId={id} />;
}
