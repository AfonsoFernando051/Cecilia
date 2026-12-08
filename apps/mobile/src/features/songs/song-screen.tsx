import type { SongDetail } from '@missa/api-client';
import { useIsModerator, useSong } from '@missa/app-core';
import { momentLabels, songStatusLabels } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { KeyStepper } from '../../ui/key-stepper';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';
import { ReportSong } from './report-song';
import { ListenLinks } from '../../ui/listen-links';
import { SongLinksEditor } from '../moderation/song-links-editor';

export function SongScreen({ songId }: { songId: string }) {
  const song = useSong(songId);
  if (song.data) return <SongDetails detail={song.data} />;
  return (
    <Screen title="Música" back>
      {song.isError ? (
        <ErrorState error={song.error} onRetry={() => void song.refetch()} />
      ) : (
        <LoadingState label="Carregando a música" />
      )}
    </Screen>
  );
}

function SongDetails({ detail }: { detail: SongDetail }) {
  const { song, latest, versions, proposed, rejected, canPropose, reportedByMe } = detail;
  const router = useRouter();
  const [readingKey, setReadingKey] = useState(latest.originalKey);
  const moderator = useIsModerator();

  return (
    <Screen title={song.title} eyebrow={song.artist} back>
      {song.status !== 'published' && (
        <Badge label={songStatusLabels[song.status]} tone="warning" />
      )}
      <Muted>{song.tags.moments.map((moment) => momentLabels[moment]).join(' · ')}</Muted>
      <Muted>{versions.length === 1 ? '1 versão' : `${versions.length} versões`}</Muted>
      {canPropose && (
        <Button
          label="Propor nova versão"
          variant="outline"
          onPress={() => router.push(`/songs/${song.id}/new-version`)}
        />
      )}
      {rejected && (
        <Panel>
          <Heading>Envio recusado pela moderação</Heading>
          <Body>{rejected.rejectionReason}</Body>
        </Panel>
      )}
      {proposed && (
        <>
          <Heading>Nova versão em moderação</Heading>
          <Muted>
            A versão publicada continua valendo até a análise. Sua proposta, no tom{' '}
            {proposed.originalKey}:
          </Muted>
          <Panel>
            <ChordSheet
              source={proposed.chordPro}
              originalKey={proposed.originalKey}
              displayKey={proposed.originalKey}
            />
          </Panel>
        </>
      )}
      <ListenLinks links={song.links} />
      <KeyStepper
        label="Tom para leitura"
        value={readingKey}
        originalKey={latest.originalKey}
        onChange={setReadingKey}
      />
      <Muted>Muda apenas a sua leitura. Tom original: {latest.originalKey}.</Muted>
      <Panel>
        <ChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={readingKey}
        />
      </Panel>
      {latest.attribution && <Muted>{latest.attribution}</Muted>}
      {moderator && song.status !== 'removed' && (
        <SongLinksEditor key={song.id} songId={song.id} links={song.links} />
      )}
      {song.status === 'published' && <ReportSong songId={song.id} reported={reportedByMe} />}
    </Screen>
  );
}
