import { startingSheet, useApiMode, useMessages, useVersionProposal } from '@missa/app-core';
import { SHEET_KINDS, type SheetKind } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { FilterGroup } from '../songs/filter-group';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Nova versão de uma música existente; só quem a enviou chega ao editor (BR06). */
export function NewVersionScreen({
  songId,
  sheet,
}: {
  songId: string;
  /** A cifra que estava aberta (BR58); sem ela, a completa. */
  sheet?: string | undefined;
}) {
  const t = useMessages();
  const router = useRouter();
  const access = useVersionProposal(songId);
  const demo = useApiMode() === 'demo';
  const [kind, setKind] = useState<SheetKind>(
    () => SHEET_KINDS.find((candidate) => candidate === sheet) ?? 'complete',
  );
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/songs/${songId}`);
  };

  if (access.state === 'loading' || access.state === 'error') {
    return (
      <Screen title={t.editor.newVersionTitle} back>
        {access.state === 'error' ? (
          <ErrorState error={access.error} onRetry={access.retry} />
        ) : (
          <LoadingState label={t.song.loading} />
        )}
      </Screen>
    );
  }

  const { song } = access.detail;
  return (
    <Screen title={t.editor.newVersionTitle} eyebrow={song.title} back>
      {demo && <Badge label={t.editor.simulatedSubmission} tone="mock" />}
      <Muted>{t.editor.currentStays}</Muted>
      {access.state === 'ready' && (
        <>
          <FilterGroup
            testID="proposal-sheet"
            label={t.sheets.kindLabel}
            options={SHEET_KINDS.map((value) => ({ value, label: t.sheets.views[value] }))}
            selected={kind}
            onSelect={(next) => next && setKind(next)}
          />
          <Muted>{`${t.sheets.kindHint[kind]} ${t.sheets.kindRestarts}`}</Muted>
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
        <EmptyState
          title={t.editor.pendingTitle}
          message={t.editor.pendingMessage}
          action={<Button label={t.editor.backToSong} onPress={back} />}
        />
      )}
      {access.state === 'not-allowed' && (
        <EmptyState
          title={t.editor.notAllowedTitle}
          message={t.editor.notAllowedMessage}
          action={<Button label={t.editor.backToSong} onPress={back} />}
        />
      )}
    </Screen>
  );
}
