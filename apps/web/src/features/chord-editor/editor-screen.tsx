'use client';

import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Cifra nova: título, autor e momentos junto da cifra (RF07, RF08, simulado). */
export function ChordEditorScreen() {
  return (
    <>
      <PageHeader
        title="Nova cifra"
        description={
          <p className="flex flex-wrap items-center gap-2">
            <MockBadge label="Envio simulado" />
            Envie somente conteúdo que você tem autorização para compartilhar.
          </p>
        }
      />
      <ChordEditor target={{ kind: 'new' }} initial={EMPTY_DRAFT} />
    </>
  );
}
