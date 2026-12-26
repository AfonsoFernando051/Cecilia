import type { SongDetail } from '@missa/api-client';
import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../ui/capo-control';
import {
  sheetViews,
  shownSheet,
  useMessages,
  useSong,
  useSongArrangement,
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
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { AddToPlaylist } from './add-to-playlist';
import { FilterGroup } from './filter-group';
import { ReportSong } from './report-song';
import { withSheet } from './sheet-path';
import { SongShare } from './song-share';
import { ListenLinks } from '../../ui/listen-links';

export function SongScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const song = useSong(songId);
  if (song.data) return <SongDetails detail={song.data} />;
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
  const [asked, setAsked] = useState<SheetView>('complete');
  const { view, version, lyricsOnly } = shownSheet(detail, asked);
  const views = sheetViews(detail);
  const { capo, setCapo, readingKey, setReadingKey } = useSongArrangement(
    song.id,
    version.originalKey,
  );
  // A playlist toca a completa (BR58): o tom que ela guarda parte do tom dessa cifra.
  const complete = useSongArrangement(song.id, latest.originalKey);

  return (
    <Screen title={song.title} eyebrow={song.artist} back>
      {song.status !== 'published' && <Badge label={t.songStatuses[song.status]} tone="warning" />}
      {song.status === 'pending' && <StatusMessage>{t.editor.submitted}</StatusMessage>}
      <Muted>{song.tags.moments.map((moment) => t.moments[moment]).join(' · ')}</Muted>
      {song.tags.themes.length > 0 && (
        <Muted>{song.tags.themes.map((theme) => t.themes[theme]).join(' · ')}</Muted>
      )}
      <Muted>{t.song.revisionCount(versions.length)}</Muted>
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
          onPress={() =>
            router.push(withSheet(`/songs/${song.id}/new-version`, lyricsOnly ? 'complete' : view))
          }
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
          <Strong>{t.song.proposalOf(t.sheets.views[proposed.kind])}</Strong>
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
          onPress={() => router.push(withSheet(`/play/song/${encodeURIComponent(song.id)}`, view))}
        />
      )}
      {song.status === 'published' && (
        <AddToPlaylist songId={song.id} arrangement={{ key: complete.readingKey, capo }} />
      )}
      <ListenLinks links={song.links} />
      {views.length > 1 && (
        <FilterGroup
          testID="song-sheets"
          label={t.sheets.label}
          options={views.map((value) => ({ value, label: t.sheets.views[value] }))}
          selected={view}
          // Tocar na que já está aberta não a desmarca: sempre há uma na tela.
          onSelect={(next) => next && setAsked(next)}
        />
      )}
      {!lyricsOnly && (
        <>
          <KeyStepper
            label={t.song.readingKey}
            value={readingKey}
            originalKey={version.originalKey}
            onChange={setReadingKey}
          />
          <CapoControl soundKey={readingKey} value={capo} onChange={setCapo} />
          <Muted>{t.song.readingKeyHint(version.originalKey)}</Muted>
          {view === 'riff' && <Muted>{t.sheets.tabFixed(version.originalKey)}</Muted>}
        </>
      )}
      <Panel>
        <ChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={shapeKey(readingKey, capo)}
          showChords={!lyricsOnly}
          showRiffs={!lyricsOnly}
          showDiagrams={!lyricsOnly}
        />
      </Panel>
      {song.status === 'published' && <SongShare songId={song.id} title={song.title} />}
      {song.status === 'published' && <ReportSong songId={song.id} reported={reportedByMe} />}
    </Screen>
  );
}
