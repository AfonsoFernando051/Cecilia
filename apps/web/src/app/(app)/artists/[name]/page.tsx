import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ArtistScreen } from '../../../../features/catalog/artist-screen';

export const metadata: Metadata = { title: t.artist.title };

export default async function Page({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <ArtistScreen name={decodeArtistName(name)} />;
}

/** O nome vem codificado na rota; um nome malformado não derruba a página. */
function decodeArtistName(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}
