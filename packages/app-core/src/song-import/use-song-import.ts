'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { canImportSongs, editSongTags, youtubeVideoId } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { newSongInput } from '../catalog/new-song-input';
import type { SongDraft } from '../catalog/use-song-submission';
import { validateSongSubmission, type SongSubmissionErrors } from '../chords/validate-submission';
import { describeError } from '../errors/describe-error';
import type { ImportedChordSheet } from '../sheet-import/use-chord-sheet-import';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';
import {
  songFromFile,
  songFromText,
  songFromVideo,
  type ImportedSong,
  type ImportNote,
  type TextOrigin,
} from './imported-song';

/** Um lote que ainda dá para conferir música por música. */
export const MAX_VIDEO_LINKS = 10;

export type ImportStatus = 'ready' | 'sending' | 'queued' | 'published' | 'failed';

export interface ImportItem {
  readonly id: number;
  readonly draft: SongDraft;
  readonly notes: readonly ImportNote[];
  readonly status: ImportStatus;
  /** Presente depois do envio: a partir daí a música não é enviada de novo nem editada aqui. */
  readonly songId: string | null;
  readonly errors: SongSubmissionErrors;
  readonly failure: string | null;
}

export type LinkFailureReason = keyof Messages['songImport']['linkFailures'];

export interface LinkFailure {
  readonly link: string;
  readonly reason: LinkFailureReason;
}

export interface Progress {
  readonly done: number;
  readonly total: number;
}

const isFinished = ({ status }: ImportItem) => status === 'queued' || status === 'published';

function linkFailureOf(error: unknown): LinkFailureReason {
  if (!isApiError(error)) return 'busy';
  if (error.message === 'video-import-unavailable') return 'unavailable';
  if (error.message === 'video-not-found') return 'notFound';
  return error.kind === 'validation' ? 'invalid' : 'busy';
}

function importFailureOf(error: unknown, t: Messages): string {
  if (isApiError(error)) {
    if (error.message === 'song-already-published') return t.songImport.duplicatePublished;
    if (error.message === 'song-already-queued') return t.songImport.duplicateQueued;
  }
  return describeError(error, t).message;
}

/**
 * Importação de músicas em lote, para quem modera ou administra (BR89): junta as cifras, deixa conferir cada
 * uma e envia todas em sequência. O servidor trata cada uma por inteiro: a falha de uma não
 * impede as outras, e enviar de novo só retoma o que faltou.
 */
export function useSongImport() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const nextId = useRef(1);
  const [items, setItems] = useState<readonly ImportItem[]>([]);
  const [linkFailures, setLinkFailures] = useState<readonly LinkFailure[]>([]);
  const [tooManyLinks, setTooManyLinks] = useState(false);
  const [reading, setReading] = useState<Progress | null>(null);
  const [sending, setSending] = useState<Progress | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [authorizationError, setAuthorizationError] = useState<string | null>(null);
  const [publishNow, setPublishNow] = useState(true);

  const change = (id: number, next: Partial<ImportItem>) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...next } : item)));

  const declare = (value: boolean) => {
    setAuthorized(value);
    setAuthorizationError(null);
  };

  const add = ({ draft, notes }: ImportedSong) => {
    const id = nextId.current++;
    setItems((current) => [
      ...current,
      { id, draft, notes, status: 'ready', songId: null, errors: {}, failure: null },
    ]);
    // A declaração vale para as músicas que estavam no lote quando foi marcada.
    declare(false);
  };

  /** `false`: não havia letra nem acordes no texto. */
  const addText = (text: string, origin: TextOrigin): boolean => {
    const song = songFromText(text, origin);
    if (song) add(song);
    return song !== null;
  };

  const readVideo = async (link: string): Promise<LinkFailureReason | null> => {
    try {
      const song = songFromVideo(await api.songImports.videoText(link), link);
      if (!song) return 'noSheet';
      add(song);
      return null;
    } catch (error) {
      return linkFailureOf(error);
    }
  };

  /** Um link por linha. Os que não viram música ficam em `linkFailures`, com o motivo. */
  const addVideos = async (text: string): Promise<void> => {
    const links = text
      .split(/\s+/)
      .map((link) => link.trim())
      .filter(Boolean);
    setTooManyLinks(links.length > MAX_VIDEO_LINKS);
    setLinkFailures([]);
    if (links.length > MAX_VIDEO_LINKS) return;
    const known = new Set(items.map(({ draft }) => youtubeVideoId(draft.youtube)));
    const failures: LinkFailure[] = [];
    for (const [index, link] of links.entries()) {
      setReading({ done: index, total: links.length });
      const videoId = youtubeVideoId(link);
      const reason = !videoId ? 'invalid' : known.has(videoId) ? 'repeated' : await readVideo(link);
      known.add(videoId);
      if (reason) failures.push({ link, reason });
    }
    setLinkFailures(failures);
    setReading(null);
  };

  const edit = (id: number, next: Partial<SongDraft>) =>
    setItems((current) =>
      current.map((item) =>
        item.id === id && !item.songId && item.status !== 'sending'
          ? {
              ...item,
              draft: editSongTags(item.draft, next),
              status: 'ready',
              errors: {},
              failure: null,
            }
          : item,
      ),
    );

  const remove = (id: number) => setItems((current) => current.filter((item) => item.id !== id));
  const clearFinished = () => setItems((current) => current.filter((item) => !isFinished(item)));

  const sendOne = async (item: ImportItem): Promise<void> => {
    const draft = { ...item.draft, authorized: true };
    const errors = validateSongSubmission(draft, t);
    if (Object.keys(errors).length > 0) {
      return change(item.id, { status: 'failed', errors, failure: t.songImport.fixFields });
    }
    change(item.id, { status: 'sending', errors: {}, failure: null });
    try {
      const { songId, status } = await api.songImports.import({
        song: newSongInput(draft),
        publish: publishNow,
      });
      change(item.id, { songId, status: status === 'published' ? 'published' : 'queued' });
    } catch (error) {
      change(item.id, { status: 'failed', failure: importFailureOf(error, t) });
    }
  };

  const send = async (): Promise<void> => {
    if (sending) return;
    if (!authorized) return setAuthorizationError(t.submission.missingAuthorization);
    const pending = items.filter((item) => !isFinished(item));
    for (const [done, item] of pending.entries()) {
      setSending({ done, total: pending.length });
      // Uma de cada vez: a seguinte precisa enxergar a que acabou de entrar.
      await sendOne(item);
    }
    await Promise.all(
      [queryKeys.moderation, ['songs'], ['song'], ['artists'], ['artist']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
    setSending(null);
  };

  const count = (status: ImportStatus) => items.filter((item) => item.status === status).length;
  const published = count('published');
  const queued = count('queued');

  return {
    items,
    addText,
    addFile: (sheet: ImportedChordSheet) => add(songFromFile(sheet)),
    addVideos,
    reading,
    linkFailures,
    tooManyLinks,
    edit,
    remove,
    clearFinished,
    authorized,
    setAuthorized: declare,
    authorizationError,
    publishNow,
    setPublishNow,
    send,
    sending,
    totals: {
      pending: items.length - published - queued,
      published,
      queued,
      failed: count('failed'),
    },
  };
}

export type SongImport = ReturnType<typeof useSongImport>;

/** Apenas para UX: o servidor recusa quem não modera nem administra. */
export function useCanImportSongs(): boolean {
  const { user } = useSession();
  return user ? canImportSongs(user) : false;
}
