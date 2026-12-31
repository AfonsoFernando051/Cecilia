import type { SongDetail } from '@missa/api-client';
import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../ui/capo-control';
import {
  sheetView,
  useSongArrangement,
  useSong,
  useMessages,
  versionOptions,
  type SheetView,
} from '@missa/app-core';

import { useRouter } from 'expo-router';
import { useState } from 'react';

import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { KeyStepper } from '../../ui/key-stepper';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';
import { AddToPlaylist } from './add-to-playlist';
import { ReportSong } from './report-song';
import { SongShare } from './song-share';
import { ListenLinks } from '../../ui/listen-links';

export function SongScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const song = useSong(songId);
  if (song.data) return <SongDetails key={songId} detail={song.data} />;
  return (
    <Screen title={t.song.title} back>
      {song.isError ? (
        <ErrorState error={song.error} onRetry={() => void song.refetch()} />
      ) : (
        <LoadingState label={t.song.loading} />
      )}
    </Screen>
  );
}

function SongDetails({ detail }: { detail: SongDetail }) {
  const t = useMessages();
  const { song, latest, versions, proposed, rejected, canPropose, reportedByMe } = detail;
  const router = useRouter();
  const [asked, setAsked] = useState<SheetView>('sheet');
  const lyricsOnly = sheetView(detail, asked) === 'lyrics';
  const options = versionOptions(detail, t);
  const openVersion = (value: string) => {
    if (value === 'lyrics') setAsked('lyrics');
    else if (value === song.id) setAsked('sheet');
    // No lugar desta, para o "Voltar" levar à Biblioteca, e não por cada versão aberta.
    else router.replace(`/songs/${encodeURIComponent(value)}`);
  };
  const { capo, setCapo, readingKey, setReadingKey } = useSongArrangement(
    song.id,
    latest.originalKey,
  );

  return (
    <Screen title={song.title} eyebrow={song.artist} back>
      {song.status !== 'published' && <Badge label={t.songStatuses[song.status]} tone="warning" />}
      {song.status === 'pending' && <StatusMessage>{t.editor.submitted}</StatusMessage>}
      {song.versionOf && <Badge label={t.versions.badges[song.versionOf.kind]} />}
      <Muted>{song.tags.moments.map((moment) => t.moments[moment]).join(' · ')}</Muted>
      {song.tags.themes.length > 0 && (
        <Muted>{song.tags.themes.map((theme) => t.themes[theme]).join(' · ')}</Muted>
      )}
      {song.tags.genres.length > 0 && (
        <Muted>{song.tags.genres.map((genre) => t.genres[genre]).join(' · ')}</Muted>
      )}
      <Muted>{t.song.revisionCount(versions.length)}</Muted>
      {options.length > 1 && (
        <SelectField
          label={t.versions.label}
          value={lyricsOnly ? 'lyrics' : song.id}
          options={options}
          onChange={openVersion}
        />
      )}
      {song.artists.map((artist) => (
        <Button
          key={artist.id}
          label={t.artist.open(artist.name)}
          variant="outline"
          onPress={() => router.push(`/artists/${encodeURIComponent(artist.id)}`)}
        />
      ))}
      {canPropose && (
        <Button
          label={t.song.proposeVersion}
          variant="outline"
          onPress={() => router.push(`/songs/${song.id}/new-version`)}
        />
      )}
      {rejected && (
        <Panel>
          <Heading>{t.song.rejected}</Heading>
          <Body>{rejected.rejectionReason}</Body>
        </Panel>
      )}
      {proposed && (
        <>
          <Heading>{t.song.proposalTitle}</Heading>
          <Muted>{t.song.proposalNotice(proposed.originalKey)}</Muted>
          <Panel>
            <ChordSheet
              source={proposed.chordPro}
              originalKey={proposed.originalKey}
              displayKey={proposed.originalKey}
            />
          </Panel>
        </>
      )}
      {song.status === 'published' && (
        <Button
          label={t.song.openMusicianMode}
          onPress={() =>
            router.push(
              `/play/song/${encodeURIComponent(song.id)}${lyricsOnly ? '?view=lyrics' : ''}`,
            )
          }
        />
      )}
      {song.status === 'published' && (
        <AddToPlaylist songId={song.id} arrangement={{ key: readingKey, capo }} />
      )}
      <ListenLinks links={song.links} />
      {!lyricsOnly && (
        <>
          <KeyStepper
            label={t.song.readingKey}
            value={readingKey}
            originalKey={latest.originalKey}
            onChange={setReadingKey}
          />
          <CapoControl soundKey={readingKey} value={capo} onChange={setCapo} />
          <Muted>{t.song.readingKeyHint(latest.originalKey)}</Muted>
          {song.versionOf?.kind === 'riff' && (
            <Muted>{t.versions.tabFixed(latest.originalKey)}</Muted>
          )}
        </>
      )}
      <Panel>
        <ChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={shapeKey(readingKey, capo)}
          showChords={!lyricsOnly}
          showRiffs={!lyricsOnly}
          showDiagrams={!lyricsOnly}
        />
      </Panel>
      {song.status === 'published' && (
        <SongShare songId={song.id} title={song.title} artist={song.artist} />
      )}
      {song.status === 'published' && <ReportSong songId={song.id} reported={reportedByMe} />}
    </Screen>
  );
}
