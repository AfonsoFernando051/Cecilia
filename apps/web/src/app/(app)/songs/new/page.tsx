import type { Metadata } from 'next';
import { ChordEditorScreen } from '../../../../features/chord-editor/editor-screen';

export const metadata: Metadata = { title: 'Nova cifra' };

export default function Page() {
  return <ChordEditorScreen />;
}
