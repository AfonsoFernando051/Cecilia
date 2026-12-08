import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ChordEditorScreen } from '../../../../features/chord-editor/editor-screen';

export const metadata: Metadata = { title: t.editor.newTitle };

export default function Page() {
  return <ChordEditorScreen />;
}
