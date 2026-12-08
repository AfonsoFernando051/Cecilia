'use client';

import { useIsModerator, useSong } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { momentLabels, seasonLabels, songStatusLabels } from '@missa/domain';
import { useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { ReportSong } from './report-song';
import { ListenLinks } from '../../components/listen-links';
import { SongLinksEditor } from '../moderation/song-links-editor';

export function SongScreen({ songId }: { songId: string }) {
  const song = useSong(songId);
  if (song.isPending) return <LoadingState label="Carregando a música" />;
  if (song.isError) return <ErrorState error={song.error} onRetry={() => void song.refetch()} />;
  return <SongDetails detail={song.data} />;
}

function SongDetails({ detail }: { detail: SongDetail }) {
  const { song, latest, versions, proposed, rejected, canPropose, reportedByMe } = detail;
  const [readingKey, setReadingKey] = useState(latest.originalKey);
  const moderator = useIsModerator();

  return (
    <article className="grid gap-6">
      <PageHeader
        eyebrow={song.artist}
        title={song.title}
        actions={
          canPropose && (
            <ButtonLink variant="outline" href={`/songs/${song.id}/new-version`}>
              Propor nova versão
            </ButtonLink>
          )
        }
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
      {rejected && (
        <div className="notice notice-danger">
          <p className="font-semibold">Envio recusado pela moderação</p>
          <p>{rejected.rejectionReason}</p>
        </div>
      )}
      {proposed && (
        <section className="notice notice-warning grid gap-3" aria-labelledby="proposal-title">
          <h2 id="proposal-title" className="text-lg">
            Nova versão em moderação
          </h2>
          <p>
            A versão publicada continua valendo até a análise. Sua proposta, no tom{' '}
            {proposed.originalKey}:
          </p>
          <div className="panel p-4">
            <TransposedChordSheet
              source={proposed.chordPro}
              originalKey={proposed.originalKey}
              displayKey={proposed.originalKey}
            />
          </div>
        </section>
      )}
      <ListenLinks links={song.links} />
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
      {latest.attribution && <p className="text-sm text-muted-foreground">{latest.attribution}</p>}
      {moderator && song.status !== 'removed' && (
        <SongLinksEditor key={song.id} songId={song.id} links={song.links} />
      )}
      {song.status === 'published' && <ReportSong songId={song.id} reported={reportedByMe} />}
    </article>
  );
}
