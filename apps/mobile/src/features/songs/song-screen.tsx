import type { SongDetail } from '@missa/api-client';
import { useIsModerator, useSong, useMessages } from '@missa/app-core';

import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { KeyStepper } from '../../ui/key-stepper';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';
import { AddToPlaylist } from './add-to-playlist';
import { ReportSong } from './report-song';
import { SongShare } from './song-share';
import { ListenLinks } from '../../ui/listen-links';
import { SongLinksEditor } from '../moderation/song-links-editor';
import { SongTagsEditor } from '../moderation/song-tags-editor';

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
  const [readingKey, setReadingKey] = useState(latest.originalKey);
  const moderator = useIsModerator();

  return (
    <Screen title={song.title} eyebrow={song.artist} back>
      {song.status !== 'published' && <Badge label={t.songStatuses[song.status]} tone="warning" />}
      {song.status === 'pending' && <StatusMessage>{t.editor.submitted}</StatusMessage>}
      <Muted>{song.tags.moments.map((moment) => t.moments[moment]).join(' · ')}</Muted>
      {song.tags.themes.length > 0 && (
        <Muted>{song.tags.themes.map((theme) => t.themes[theme]).join(' · ')}</Muted>
      )}
      <Muted>{t.song.versionCount(versions.length)}</Muted>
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
          onPress={() => router.push(`/play/song/${encodeURIComponent(song.id)}`)}
        />
      )}
      {song.status === 'published' && <AddToPlaylist songId={song.id} />}
      <ListenLinks links={song.links} />
      <KeyStepper
        label={t.song.readingKey}
        value={readingKey}
        originalKey={latest.originalKey}
        onChange={setReadingKey}
      />
      <Muted>{t.song.readingKeyHint(latest.originalKey)}</Muted>
      <Panel>
        <ChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={readingKey}
          showDiagrams
        />
      </Panel>
      {song.status === 'published' && <SongShare songId={song.id} title={song.title} />}
      {moderator && song.status !== 'removed' && (
        <>
          <SongTagsEditor key={`tags-${song.id}`} songId={song.id} tags={song.tags} />
          <SongLinksEditor key={song.id} songId={song.id} links={song.links} />
        </>
      )}
      {song.status === 'published' && <ReportSong songId={song.id} reported={reportedByMe} />}
    </Screen>
  );
}
