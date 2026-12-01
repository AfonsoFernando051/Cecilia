import { Badge } from '../../ui/badge';
import { Screen } from '../../ui/screen';
import { Muted } from '../../ui/text';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Cifra nova: título, autor e momentos junto da cifra (RF07, RF08, simulado). */
export function ChordEditorScreen() {
  return (
    <Screen title="Nova cifra" back>
      <Badge label="Envio simulado" tone="mock" />
      <Muted>Envie somente conteúdo que você tem autorização para compartilhar.</Muted>
      <ChordEditor target={{ kind: 'new' }} initial={EMPTY_DRAFT} />
    </Screen>
  );
}
