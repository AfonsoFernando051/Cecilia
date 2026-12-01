'use client';

import { queryKeys, type SongDetail } from '@missa/api-client';
import { momentLabels, seasonLabels, songStatusLabels } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { useApi } from '../../providers/data-provider';

export function SongScreen({ songId }: { songId: string }) {
  const api = useApi();
  const song = useQuery({ queryKey: queryKeys.song(songId), queryFn: () => api.songs.get(songId) });
  if (song.isPending) return <LoadingState label="Carregando a música" />;
  if (song.isError) return <ErrorState error={song.error} onRetry={() => void song.refetch()} />;
  return <SongDetails detail={song.data} />;
}

function SongDetails({ detail }: { detail: SongDetail }) {
  const { song, latest, versions } = detail;
  const [readingKey, setReadingKey] = useState(latest.originalKey);

  return (
    <article className="grid gap-6">
      <PageHeader
        eyebrow={song.artist}
        title={song.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            {song.status !== 'published' && (
              <span className="badge badge-warning">{songStatusLabels[song.status]}</span>
            )}
            {song.tags.moments.map((moment) => (
              <span key={moment} className="badge">
                {momentLabels[moment]}
              </span>
            ))}
            {song.tags.seasons.map((season) => (
              <span key={season} className="badge">
                {seasonLabels[season]}
              </span>
            ))}
            <span className="text-sm">
              {versions.length === 1 ? '1 versão' : `${versions.length} versões`}
            </span>
          </div>
        }
      />
      <div className="grid justify-items-start gap-1">
        <span className="text-sm font-semibold" aria-hidden>
          Tom para leitura
        </span>
        <KeyStepper
          label="Tom para leitura"
          value={readingKey}
          originalKey={latest.originalKey}
          onChange={setReadingKey}
        />
        <p className="text-sm text-muted-foreground">
          Muda apenas a sua leitura. Tom original: {latest.originalKey}.
        </p>
      </div>
      <div className="panel p-4">
        <TransposedChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={readingKey}
        />
      </div>
    </article>
  );
}
