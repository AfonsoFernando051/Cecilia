'use client';

import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../components/capo-control';
import {
  shownSheet,
  useSongArrangement,
  useMessages,
  usePreferences,
  useSong,
} from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { resolveDisplayKey } from '@missa/domain';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { ListenLinks } from '../../components/listen-links';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { fromLibrary, SHEET_PARAM, useLibraryBack, withSheet } from '../catalog/library-location';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import {
  FocusControls,
  ReadingSettings,
  Stage,
  StageControls,
  StageExit,
  StageHeader,
} from './stage';
import { GiveKey } from './give-key';
import { KeyForMyVoice } from './key-for-my-voice';
import { usePageAutoScroll } from './use-page-auto-scroll';

/**
 * Música avulsa da Biblioteca no modo músico, sem evento nem repertório (BR28, RF32).
 * Exige conexão: não há cópia baixada nem leitura offline de música avulsa.
 */
export function SongMusicianScreen({ songId }: { songId: string }) {
  const t = useMessages();
  const song = useSong(songId);
  useWakeLock();

  if (song.isPending)
    return (
      <Notice>
        <LoadingState label={t.musician.openingSong} />
      </Notice>
    );
  if (song.isError) {
    return (
      <Notice>
        <ErrorState error={song.error} onRetry={() => void song.refetch()} />
        <BackToSong songId={songId} />
      </Notice>
    );
  }
  if (song.data.song.status !== 'published') {
    return (
      <Notice>
        <EmptyState
          title={t.musician.songNotAvailableTitle}
          message={t.musician.songNotAvailableMessage}
        />
        <BackToSong songId={songId} />
      </Notice>
    );
  }
  return <SongPlayer songId={songId} detail={song.data} />;
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <main id="content" className="frame grid gap-4 py-10">
      {children}
    </main>
  );
}

function BackToSong({ songId }: { songId: string }) {
  const t = useMessages();
  const library = useLibraryBack();
  return (
    <ButtonLink
      href={fromLibrary(`/songs/${songId}`, library)}
      variant="outline"
      className="justify-self-start"
    >
      {t.musician.backToSong}
    </ButtonLink>
  );
}

function SongPlayer({ songId, detail }: { songId: string; detail: SongDetail }) {
  const t = useMessages();
  const preferences = usePreferences();
  const { song } = detail;
  const { view, version, lyricsOnly } = shownSheet(detail, useSearchParams().get(SHEET_PARAM));
  // Pessoal e só desta sessão de leitura, como o Modo ensaio do repertório.
  const [rehearsing, setRehearsing] = useState(false);
  const [focused, setFocused] = useState(false);
  const autoScroll = usePageAutoScroll(songId);
  const preferenceKey = `song:${songId}`;
  // A música aberta da Biblioteca volta para ela, mesmo depois do modo músico e do afinador.
  const library = useLibraryBack();
  const { capo, setCapo } = useSongArrangement(songId, version.originalKey);
  const display = resolveDisplayKey({
    eventKey: version.originalKey,
    personalKey: preferences.personalKeys[preferenceKey] ?? null,
  });

  return (
    <Stage>
      <StageHeader
        exit={<StageExit href={fromLibrary(withSheet(`/songs/${songId}`, view), library)} />}
        tunerBackTo={fromLibrary(withSheet(`/play/song/${songId}`, view), library)}
        focused={focused}
        settings={
          <ReadingSettings
            lyricsOnly={lyricsOnly}
            rehearsing={rehearsing}
            onRehearsingChange={setRehearsing}
            autoScroll={autoScroll}
            onFocus={() => setFocused(true)}
          />
        }
      />
      <main
        id="content"
        className="mx-auto grid w-full max-w-4xl flex-1 content-start gap-4 px-4 py-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <h1>{song.title}</h1>
          {view !== 'complete' && <span className="badge">{t.sheets.views[view]}</span>}
        </div>
        {!focused && (
          <div className="flex flex-wrap items-end gap-3">
            {!lyricsOnly && <CapoControl soundKey={display.key} value={capo} onChange={setCapo} />}
            <GiveKey soundKey={display.key} />
            <KeyForMyVoice
              versionId={version.id}
              originalKey={version.originalKey}
              currentKey={display.key}
              melody={version.melody}
              onUse={(key) =>
                preferences.setPersonalKey(preferenceKey, key === version.originalKey ? null : key)
              }
            />
          </div>
        )}
        {view === 'riff' && !focused && (
          <p className="text-sm">{t.sheets.tabFixed(version.originalKey)}</p>
        )}
        {rehearsing && <ListenLinks links={song.links} />}
        <TransposedChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={shapeKey(display.key, capo)}
          showChords={preferences.showChords && !lyricsOnly}
          showDiagrams={preferences.showChordDiagrams && !lyricsOnly}
          showRiffs={preferences.showRiffs && !lyricsOnly}
          fontSize={preferences.fontSize}
          chordPreview
        />
      </main>
      {focused ? (
        <FocusControls autoScroll={autoScroll} onShowControls={() => setFocused(false)} />
      ) : (
        <StageControls
          displayKey={display.key}
          referenceKey={version.originalKey}
          onKeyChange={(key) =>
            preferences.setPersonalKey(preferenceKey, key === version.originalKey ? null : key)
          }
          onFocus={() => setFocused(true)}
          autoScroll={autoScroll}
          notice={
            display.source === 'personal' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-warning">
                  {t.musician.songOriginalKey(version.originalKey)}
                </span>
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => preferences.setPersonalKey(preferenceKey, null)}
                >
                  {t.musician.backToOriginalKey}
                </Button>
              </div>
            )
          }
        />
      )}
    </Stage>
  );
}
