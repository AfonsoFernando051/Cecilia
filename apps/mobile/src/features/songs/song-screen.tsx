import { queryKeys, type SongDetail } from '@missa/api-client';
import { useApi } from '@missa/app-core';
import { momentLabels, songStatusLabels } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Badge } from '../../ui/badge';
import { ChordSheet } from '../../ui/chord-sheet';
import { KeyStepper } from '../../ui/key-stepper';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';

export function SongScreen({ songId }: { songId: string }) {
  const api = useApi();
  const song = useQuery({ queryKey: queryKeys.song(songId), queryFn: () => api.songs.get(songId) });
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
  const { song, latest, versions } = detail;
  const [readingKey, setReadingKey] = useState(latest.originalKey);

  return (
    <Screen title={song.title} eyebrow={song.artist} back>
      {song.status !== 'published' && (
        <Badge label={songStatusLabels[song.status]} tone="warning" />
      )}
      <Muted>{song.tags.moments.map((moment) => momentLabels[moment]).join(' · ')}</Muted>
      <Muted>{versions.length === 1 ? '1 versão' : `${versions.length} versões`}</Muted>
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
    </Screen>
  );
}
