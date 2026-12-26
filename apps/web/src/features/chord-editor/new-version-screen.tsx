'use client';

import { startingSheet, useApiMode, useMessages, useVersionProposal } from '@missa/app-core';
import { SHEET_KINDS, type SheetKind } from '@missa/domain';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { FilterGroup } from '../catalog/filter-group';
import { SHEET_PARAM } from '../catalog/library-location';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Nova versão de uma música existente; só quem a enviou chega ao editor (BR06). */
export function NewVersionScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const access = useVersionProposal(songId);
  const demo = useApiMode() === 'demo';
  const asked = useSearchParams().get(SHEET_PARAM);
  const [kind, setKind] = useState<SheetKind>(
    () => SHEET_KINDS.find((candidate) => candidate === asked) ?? 'complete',
  );
  if (access.state === 'loading') return <LoadingState label={t.song.loading} />;
  if (access.state === 'error') return <ErrorState error={access.error} onRetry={access.retry} />;

  const { song } = access.detail;
  const back = <ButtonLink href={`/songs/${songId}`}>{t.editor.backToSong}</ButtonLink>;
  return (
    <>
      <PageHeader
        eyebrow={song.title}
        title={t.editor.newVersionTitle}
        description={
          <p className="flex flex-wrap items-center gap-2">
            {demo && <MockBadge label={t.editor.simulatedSubmission} />}
            {t.editor.currentStays}
          </p>
        }
      />
      {access.state === 'ready' && (
        <>
          <div className="mb-6 grid gap-2">
            <FilterGroup
              label={t.sheets.kindLabel}
              options={SHEET_KINDS.map((value) => ({ value, label: t.sheets.views[value] }))}
              selected={kind}
              onSelect={(next) => next && setKind(next)}
            />
            <p className="text-sm text-muted-foreground">
              {t.sheets.kindHint[kind]} {t.sheets.kindRestarts}
            </p>
          </div>
          <ChordEditor
            key={kind}
            target={{ kind: 'new-version', songId, sheet: kind }}
            initial={{
              ...EMPTY_DRAFT,
              artists: song.artists.length ? song.artists.map(({ name }) => name) : [song.artist],
              ...startingSheet(access.detail, kind),
              // Sem mudança, a versão não propõe marcações novas (BR21).
              moments: song.tags.moments,
              seasons: song.tags.seasons,
              themes: song.tags.themes,
            }}
          />
        </>
      )}
      {access.state === 'in-moderation' && (
        <EmptyState title={t.editor.pendingTitle} message={t.editor.pendingMessage} action={back} />
      )}
      {access.state === 'not-allowed' && (
        <EmptyState
          title={t.editor.notAllowedTitle}
          message={t.editor.notAllowedMessage}
          action={back}
        />
      )}
    </>
  );
}
