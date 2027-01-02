'use client';

import {
  useArtistGenres,
  useMessages,
  useSameTitleSongs,
  type ImportNote,
  type SongDraft,
} from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import Link from 'next/link';
import { Button } from '../../components/ui/button';

interface ImportNotesProps {
  readonly draft: SongDraft;
  readonly notes: readonly ImportNote[];
  readonly onEdit: (next: Partial<SongDraft>) => void;
}

function describeNote(note: ImportNote, { songImport: t }: Messages): string {
  switch (note.kind) {
    case 'key-deduced':
      return note.certain ? t.keyDeduced(note.key) : t.keyUncertain(note.key);
    case 'outside-chords':
      return t.outsideChords(note.chords.join(', '));
    case 'capo':
      return t.capo(note.fret);
    case 'no-chords':
      return t.noChords;
    case 'channel-only':
      return t.channelOnly;
    case 'only-first':
      return t.onlyFirst(note.count);
  }
}

/** O que conferir nesta música: dúvidas da fonte, títulos repetidos e gênero em branco. */
export function ImportNotes({ draft, notes, onEdit }: ImportNotesProps) {
  const t = useMessages();
  const sameTitle = useSameTitleSongs(draft.title);
  const lacksGenre = draft.themes.includes('fellowship') && draft.genres.length === 0;
  const artistGenres = useArtistGenres(draft.artists, lacksGenre);
  const warnsOfTitle = sameTitle.length > 0 && !draft.versionOf;
  if (notes.length === 0 && !lacksGenre && !warnsOfTitle) return null;

  return (
    <div className="notice notice-warning grid justify-items-start gap-2">
      <p className="font-semibold">{t.songImport.notes}</p>
      {notes.length > 0 && (
        <ul className="grid gap-1">
          {notes.map((note) => (
            <li key={note.kind}>{describeNote(note, t)}</li>
          ))}
        </ul>
      )}
      {lacksGenre && <p>{t.songImport.noGenre}</p>}
      {lacksGenre && artistGenres.length > 0 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onEdit({ genres: artistGenres })}
        >
          {t.songImport.useGenres(artistGenres.map((genre) => t.genres[genre]).join(', '))}
        </Button>
      )}
      {warnsOfTitle && (
        <>
          <p>{t.songImport.sameTitle}</p>
          <ul aria-label={t.songImport.sameTitleList} className="grid gap-1">
            {sameTitle.map(({ id, title, artist }) => (
              <li key={id}>
                <Link href={`/songs/${id}`} target="_blank">
                  {title} · {artist}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
