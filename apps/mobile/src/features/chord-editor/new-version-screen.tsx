import { useApiMode, useVersionProposal, useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { ChordEditor, EMPTY_DRAFT } from './chord-editor';

/** Nova versão de uma música existente; só quem a enviou chega ao editor (BR06). */
export function NewVersionScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const router = useRouter();
  const access = useVersionProposal(songId);
  const demo = useApiMode() === 'demo';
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

  const { song, latest } = access.detail;
  return (
    <Screen title={t.editor.newVersionTitle} eyebrow={song.title} back>
      {demo && <Badge label={t.editor.simulatedSubmission} tone="mock" />}
      <Muted>{t.editor.currentStays}</Muted>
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
