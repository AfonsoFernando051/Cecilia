import type { VideoText } from '@missa/api-client';
import {
  estimateKey,
  formatKey,
  parseChordPro,
  readChordProFile,
  readVideoSheet,
  type ChordSheetConversion,
} from '@missa/chords';
import { cleanArtistNames, MAX_SONG_ARTISTS, splitArtistCredit } from '@missa/domain';
import type { SongDraft } from '../catalog/use-song-submission';
import type { ImportedChordSheet } from '../sheet-import/use-chord-sheet-import';

/** O que quem importa precisa conferir, porque a fonte não o disse ou deixou dúvida. */
export type ImportNote =
  | { readonly kind: 'key-deduced'; readonly key: string; readonly certain: boolean }
  | { readonly kind: 'outside-chords'; readonly chords: readonly string[] }
  | { readonly kind: 'capo'; readonly fret: number }
  | { readonly kind: 'no-chords' }
  | { readonly kind: 'channel-only' }
  | { readonly kind: 'only-first'; readonly count: number };

export interface ImportedSong {
  readonly draft: SongDraft;
  readonly notes: readonly ImportNote[];
}

/** Em que fonte o texto foi alinhado: a do site de cifras, de largura fixa, ou a do YouTube. */
export type TextOrigin = 'sheet' | 'video';

/** O tom do formulário quando nem a fonte nem os acordes o dizem. */
const DEFAULT_KEY = 'G';

type SheetText = Pick<ChordSheetConversion, 'chordPro' | 'title'>;

const draftOf = (sheet: SheetText, originalKey: string, artists: readonly string[]): SongDraft => ({
  title: sheet.title ?? '',
  artists: artists.length > 0 ? artists : [''],
  originalKey,
  chordPro: sheet.chordPro,
  moments: [],
  seasons: [],
  themes: [],
  genres: [],
  youtube: '',
  spotify: '',
  authorized: false,
});

function describeSheet(
  sheet: { readonly chordPro: string; readonly key: string | null },
  capo: number | null,
) {
  const notes: ImportNote[] = [];
  const estimate = estimateKey(parseChordPro(sheet.chordPro));
  if (!estimate) notes.push({ kind: 'no-chords' });
  const deduced = estimate && formatKey(estimate.key);
  if (estimate && deduced && !sheet.key) {
    notes.push({ kind: 'key-deduced', key: deduced, certain: estimate.certain });
    if (estimate.outside.length > 0) {
      notes.push({ kind: 'outside-chords', chords: estimate.outside });
    }
  }
  if (capo) notes.push({ kind: 'capo', fret: capo });
  return { notes, originalKey: sheet.key ?? deduced ?? DEFAULT_KEY };
}

const writtenKey = ({ chordPro, key }: ChordSheetConversion) => ({
  chordPro,
  key: key && formatKey(key),
});

/** A música de um arquivo que o importador do editor já leu (RF49). */
export function songFromFile(sheet: ImportedChordSheet): ImportedSong {
  const { notes, originalKey } = describeSheet(
    { chordPro: sheet.chordPro, key: sheet.originalKey },
    null,
  );
  return { draft: draftOf(sheet, originalKey, splitArtistCredit(sheet.artist ?? '')), notes };
}

/** A música da descrição de um vídeo: o compositor vem antes do canal. `null` sem cifra. */
export function songFromVideo(video: VideoText, url: string): ImportedSong | null {
  const sheet = readVideoSheet(video);
  if (!sheet) return null;
  const { notes, originalKey } = describeSheet(writtenKey(sheet), sheet.capo);
  const artists = cleanArtistNames([
    ...splitArtistCredit(sheet.artist ?? ''),
    video.channelTitle,
  ]).slice(0, MAX_SONG_ARTISTS);
  return {
    draft: { ...draftOf(sheet, originalKey, artists), youtube: url },
    notes: sheet.artist ? notes : [...notes, { kind: 'channel-only' }],
  };
}

/** A música de um texto colado. `null` quando não há o que importar. */
export function songFromText(text: string, origin: TextOrigin): ImportedSong | null {
  if (origin === 'video') {
    const sheet = readVideoSheet({ title: '', description: text });
    if (!sheet) return null;
    const { notes, originalKey } = describeSheet(writtenKey(sheet), sheet.capo);
    return {
      draft: draftOf(sheet, originalKey, splitArtistCredit(sheet.artist ?? '')),
      notes,
    };
  }
  const sheet = readChordProFile(text);
  if (sheet.chordPro === '') return null;
  const { notes, originalKey } = describeSheet(writtenKey(sheet), sheet.capo);
  return {
    draft: draftOf(sheet, originalKey, splitArtistCredit(sheet.artist ?? '')),
    notes: sheet.songCount > 1 ? [...notes, { kind: 'only-first', count: sheet.songCount }] : notes,
  };
}
