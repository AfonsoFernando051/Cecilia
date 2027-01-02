import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SongImportScreen } from '../../../features/song-import/song-import-screen';

export const metadata: Metadata = { title: t.songImport.title };

export default function Page() {
  return <SongImportScreen />;
}
