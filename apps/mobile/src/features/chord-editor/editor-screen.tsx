import { useApiMode, useMessages } from '@missa/app-core';
import { Badge } from '../../ui/badge';
import { Screen } from '../../ui/screen';
import { Muted } from '../../ui/text';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Cifra nova: título, autor e momentos junto da cifra (RF07, RF08, simulado). */
export function ChordEditorScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <Screen title={t.editor.newTitle} back>
      {demo && <Badge label={t.editor.simulatedSubmission} tone="mock" />}
      <Muted>{t.editor.onlyAuthorized}</Muted>
      <ChordEditor target={{ kind: 'new' }} initial={EMPTY_DRAFT} />
    </Screen>
  );
}
