'use client';

import {
  sheetView,
  useSongArrangement,
  useMessages,
  usePreferences,
  useSong,
  sheetKey,
} from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { resolveDisplayKey } from '@missa/domain';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { ListenLinks } from '../../components/listen-links';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { fromLibrary, useLibraryBack, VIEW_PARAM, withView } from '../catalog/library-location';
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
import { PersonalNote } from './personal-note';
import { ReadingCapo } from './reading-capo';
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
  const { song, latest } = detail;
  const view = sheetView(detail, useSearchParams().get(VIEW_PARAM));
  const lyricsOnly = view === 'lyrics';
  // Pessoal e só desta sessão de leitura, como o Modo ensaio do repertório.
  const [rehearsing, setRehearsing] = useState(false);
  const [focused, setFocused] = useState(false);
  const autoScroll = usePageAutoScroll(songId);
  const preferenceKey = `song:${songId}`;
  // A música aberta da Biblioteca volta para ela, mesmo depois do modo músico e do afinador.
  const library = useLibraryBack();
  const { capo, setCapo } = useSongArrangement(songId, latest.originalKey);
  const display = resolveDisplayKey({
    eventKey: latest.originalKey,
    personalKey: preferences.personalKeys[preferenceKey] ?? null,
  });

  return (
    <Stage>
      <StageHeader
        exit={<StageExit href={fromLibrary(withView(`/songs/${songId}`, view), library)} />}
        tunerBackTo={fromLibrary(withView(`/play/song/${songId}`, view), library)}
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
          {song.versionOf && (
            <span className="badge">{t.versions.badges[song.versionOf.kind]}</span>
          )}
          {lyricsOnly && <span className="badge">{t.versions.lyrics}</span>}
        </div>
        {!focused && (
          <div className="flex flex-wrap items-end gap-3">
            {!lyricsOnly && <ReadingCapo soundKey={display.key} value={capo} onChange={setCapo} />}
            <GiveKey soundKey={display.key} />
            <KeyForMyVoice
              versionId={latest.id}
              originalKey={latest.originalKey}
              currentKey={display.key}
              melody={latest.melody}
              onUse={(key) =>
                preferences.setPersonalKey(preferenceKey, key === latest.originalKey ? null : key)
              }
            />
          </div>
        )}
        {song.versionOf?.kind === 'riff' && !focused && (
          <p className="text-sm">{t.versions.tabFixed(latest.originalKey)}</p>
        )}
        {rehearsing && <ListenLinks links={song.links} />}
        <PersonalNote songId={songId} readOnly={focused} />
        <TransposedChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={sheetKey({ soundKey: display.key, capo, instrument: preferences.instrument })}
          instrument={preferences.instrument}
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
          referenceKey={latest.originalKey}
          onKeyChange={(key) =>
            preferences.setPersonalKey(preferenceKey, key === latest.originalKey ? null : key)
          }
          onFocus={() => setFocused(true)}
          autoScroll={autoScroll}
          notice={
            display.source === 'personal' && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-warning">
                  {t.musician.songOriginalKey(latest.originalKey)}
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
