'use client';

import { useApiMode, useMessages } from '@missa/app-core';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Cifra nova: título, autor e momentos junto da cifra (RF07, RF08, simulado). */
export function ChordEditorScreen() {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <>
      <PageHeader
        title={t.editor.newTitle}
        description={
          <p className="flex flex-wrap items-center gap-2">
            {demo && <MockBadge label={t.editor.simulatedSubmission} />}
            {t.editor.onlyAuthorized}
          </p>
        }
      />
      <ChordEditor target={{ kind: 'new' }} initial={EMPTY_DRAFT} />
    </>
  );
}
