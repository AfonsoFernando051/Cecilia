'use client';

import { momentLabels, resolveDisplayKey } from '@missa/domain';
import type { StoredRevision } from '@missa/sync';
import { AArrowDown, AArrowUp, ChevronLeft, ChevronRight, CloudOff, Moon, X } from 'lucide-react';
import { useTheme } from 'next-themes';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeySelector } from '../../components/key-selector';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { useDownloads } from '../downloads/downloads';
import { useMockSettings } from '../prototype-tools/mock-settings';
import { usePreferences } from '../preferences/preferences';
import { useItemNavigation } from './use-item-navigation';
import { usePlayableSetlist, type PlayableSetlist } from './use-playable-setlist';
import { useWakeLock } from './use-wake-lock';

interface MusicianScreenProps {
  readonly eventId: string;
  readonly initialItem?: number;
}

/** Execução sem navegação global, com controles grandes (DESIGN_SYSTEM). */
export function MusicianScreen({ eventId, initialItem = 1 }: MusicianScreenProps) {
  const setlist = usePlayableSetlist(eventId);
  useWakeLock();

  if (setlist.status === 'ready' && setlist.revision.manifest.items.length > 0) {
    return <Player eventId={eventId} initialItem={initialItem} setlist={setlist} />;
  }
  return (
    <main id="content" className="frame grid gap-4 py-10">
      {setlist.status === 'loading' && <LoadingState label="Abrindo o repertório" />}
      {(setlist.status === 'not-published' || setlist.status === 'ready') && (
        <EmptyState
          title="Nenhum repertório publicado"
          message="O modo músico usa a revisão publicada pela coordenação."
        />
      )}
      {setlist.status === 'error' && (
        <>
          <ErrorState error={setlist.error} onRetry={setlist.retry} />
          <p>Baixe o repertório antes de ficar sem conexão para tocar offline.</p>
        </>
      )}
      <ButtonLink href={`/events/${eventId}`} variant="secondary" className="justify-self-start">
        Voltar ao evento
      </ButtonLink>
    </main>
  );
}

type ReadySetlist = Extract<PlayableSetlist, { status: 'ready' }>;

function StatusBar({ eventId, setlist }: { eventId: string; setlist: ReadySetlist }) {
  const { offline } = useMockSettings();
  const downloads = useDownloads();
  const { manifest }: StoredRevision = setlist.revision;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
      <span>{manifest.eventTitle}</span>
      <span>· Revisão {manifest.revision}</span>
      <span className={setlist.source === 'local' ? 'badge badge-success' : 'badge'}>
        {setlist.source === 'local' ? 'Cópia baixada' : 'Lendo do servidor (simulado)'}
      </span>
      {offline && (
        <span className="badge badge-warning">
          <CloudOff aria-hidden size={14} /> Sem conexão
        </span>
      )}
      {setlist.updateAvailable && (
        <Button variant="secondary" compact onClick={() => void downloads.download(eventId)}>
          Atualizar para a revisão nova
        </Button>
      )}
    </div>
  );
}

function Player({
  eventId,
  initialItem,
  setlist,
}: {
  eventId: string;
  initialItem: number;
  setlist: ReadySetlist;
}) {
  const { manifest, payloads } = setlist.revision;
  const navigation = useItemNavigation(manifest.items.length, initialItem);
  const preferences = usePreferences();
  const { resolvedTheme, setTheme } = useTheme();
  const item = manifest.items[navigation.index];
  if (!item) return null;

  const display = resolveDisplayKey({
    eventKey: item.eventKey,
    personalKey: preferences.personalKeys[item.itemKey] ?? null,
  });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <ButtonLink
            href={`/events/${eventId}`}
            variant="ghost"
            className="icon-button"
            aria-label="Sair do modo músico"
          >
            <X aria-hidden />
          </ButtonLink>
          <span className="font-serif text-lg" aria-live="polite">
            {navigation.index + 1} de {manifest.items.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              className="icon-button"
              aria-label="Diminuir fonte"
              onClick={() => preferences.changeFontSize(-1)}
            >
              <AArrowDown aria-hidden />
            </Button>
            <Button
              variant="ghost"
              className="icon-button"
              aria-label="Aumentar fonte"
              onClick={() => preferences.changeFontSize(1)}
            >
              <AArrowUp aria-hidden />
            </Button>
            <Button
              variant="ghost"
              className="icon-button"
              aria-label="Alternar tema claro e escuro"
              onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            >
              <Moon aria-hidden />
            </Button>
          </div>
        </div>
      </header>
      <main
        id="content"
        className="mx-auto grid w-full max-w-4xl flex-1 content-start gap-5 px-4 py-6"
      >
        <StatusBar eventId={eventId} setlist={setlist} />
        <div className="grid gap-1">
          {item.moment && <p className="moment-label">{momentLabels[item.moment]}</p>}
          <h1 className="text-3xl">{item.songTitle}</h1>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <KeySelector
            label="Tom"
            value={display.key}
            withStepButtons
            onChange={(key) =>
              preferences.setPersonalKey(item.itemKey, key === item.eventKey ? null : key)
            }
          />
          {display.source === 'personal' && (
            <>
              <span className="badge badge-warning">Tom pessoal (evento: {item.eventKey})</span>
              <Button
                variant="ghost"
                compact
                onClick={() => preferences.setPersonalKey(item.itemKey, null)}
              >
                Voltar ao tom do evento
              </Button>
            </>
          )}
          <label className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={preferences.showChords}
              onChange={(e) => preferences.setShowChords(e.currentTarget.checked)}
            />
            Mostrar acordes
          </label>
        </div>
        <TransposedChordSheet
          source={payloads[item.songVersionId] ?? ''}
          originalKey={item.originalKey}
          displayKey={display.key}
          showChords={preferences.showChords}
          fontSize={preferences.fontSize}
        />
      </main>
      <nav
        aria-label="Itens do repertório"
        className="sticky bottom-0 border-t border-border bg-background px-4 py-3"
      >
        <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3">
          <Button variant="secondary" disabled={navigation.isFirst} onClick={navigation.previous}>
            <ChevronLeft aria-hidden />
            Anterior
          </Button>
          <Button disabled={navigation.isLast} onClick={navigation.next}>
            Próxima
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </nav>
    </div>
  );
}
