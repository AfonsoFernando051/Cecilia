'use client';

import { useApiMode, useVersionProposal, useMessages } from '@missa/app-core';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Nova versão de uma música existente; só quem a enviou chega ao editor (BR06). */
export function NewVersionScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const access = useVersionProposal(songId);
  const demo = useApiMode() === 'demo';
  if (access.state === 'loading') return <LoadingState label={t.song.loading} />;
  if (access.state === 'error') return <ErrorState error={access.error} onRetry={access.retry} />;

  const { song, latest } = access.detail;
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
        <ChordEditor
          target={{ kind: 'new-version', songId }}
          initial={{
            ...EMPTY_DRAFT,
            artists: song.artists.length ? song.artists.map(({ name }) => name) : [song.artist],
            originalKey: latest.originalKey,
            chordPro: latest.chordPro,
            melodyLowest: latest.melody?.lowest ?? null,
            melodyHighest: latest.melody?.highest ?? null,
            // Sem mudança, a versão não propõe marcações novas (BR21).
            moments: song.tags.moments,
            seasons: song.tags.seasons,
            themes: song.tags.themes,
            genres: song.tags.genres,
          }}
        />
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
