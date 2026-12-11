import type { SetlistPdfFormat, SetlistPdfSource } from '@missa/api-client';
import { parseChordPro, parseKey, transposeSong, type Line, type Song } from '@missa/chords';
import {
  hasSavedSetlistDraft,
  type MinistryEvent,
  type SetlistItem,
  type VersionPermissions,
} from '@missa/domain';
import type { Transactions } from '../../kernel/application/ports';
import { ApplicationError } from '../../kernel/application/errors';
import type { EventLookup, MinistryAuthorization, SetlistRepository } from './ports';

interface PdfVersion {
  readonly songTitle: string;
  readonly originalKey: string;
  readonly chordPro: string;
  readonly attribution: string | null;
  readonly permissions: Pick<VersionPermissions, 'pdfExport' | 'transposition'>;
}

interface PdfCatalog {
  contents(ids: readonly string[]): Promise<ReadonlyMap<string, PdfVersion>>;
}

export interface SetlistPdfItem {
  readonly item: SetlistItem;
  readonly title: string | null;
  readonly attribution: string | null;
  readonly key: string | null;
  readonly usesOriginalKey: boolean;
  readonly song: Song | null;
}

export interface SetlistPdfDocument {
  readonly event: MinistryEvent;
  readonly revision: number | null;
  readonly items: readonly SetlistPdfItem[];
}

interface SetlistPdfDependencies {
  readonly setlists: Pick<SetlistRepository, 'readDraft' | 'latestRevision'>;
  readonly events: EventLookup;
  readonly access: Pick<MinistryAuthorization, 'requireCapability'>;
  readonly catalog: PdfCatalog;
  readonly transactions: Transactions;
}

export class SetlistPdf {
  constructor(private readonly deps: SetlistPdfDependencies) {}

  async prepare(
    userId: string,
    eventId: string,
    source: SetlistPdfSource,
    format: SetlistPdfFormat = 'chords',
  ): Promise<SetlistPdfDocument> {
    const { event, snapshot } = await this.deps.transactions.run(async () => {
      const event = await this.deps.events.get(userId, eventId, 'read');
      return { event, snapshot: await this.snapshot(userId, event, source) };
    });
    if (!snapshot) throw new ApplicationError('not-found', 'setlist-pdf-empty');
    const versions = await this.deps.catalog.contents(
      snapshot.items.map((item) => item.songVersionId),
    );
    return {
      event,
      revision: snapshot.revision,
      items: snapshot.items.map((item) =>
        prepareItem(item, versions.get(item.songVersionId), format),
      ),
    };
  }

  private async snapshot(userId: string, event: MinistryEvent, source: SetlistPdfSource) {
    if (source === 'draft') {
      await this.deps.access.requireCapability(userId, event.ministryId, 'manage_setlists');
      const { draft, draftVersion } = await this.deps.setlists.readDraft(event.id, true);
      if (!hasSavedSetlistDraft(draft, draftVersion)) return null;
      return { items: draft.items, revision: null };
    }
    const published = await this.deps.setlists.latestRevision(event.id);
    return published && { items: published.items, revision: published.number };
  }
}

function prepareItem(
  item: SetlistItem,
  content: PdfVersion | undefined,
  format: SetlistPdfFormat,
): SetlistPdfItem {
  const title = content?.songTitle ?? null;
  const attribution = content?.attribution ?? null;
  if (!content?.permissions.pdfExport) {
    return { item, title, attribution, key: null, usesOriginalKey: false, song: null };
  }
  const song = parseChordPro(content.chordPro);
  if (format === 'lyrics') {
    return { item, title, attribution, key: null, usesOriginalKey: false, song: lyricsOnly(song) };
  }
  const from = parseKey(content.originalKey);
  const to = parseKey(item.eventKey);
  const canUseEventKey = content.permissions.transposition && from && to;
  const key = canUseEventKey ? item.eventKey : content.originalKey;
  return {
    item,
    title,
    attribution,
    key,
    usesOriginalKey: key !== item.eventKey,
    song: canUseEventKey ? transposeSong(song, { from, to }) : song,
  };
}

function lyricsOnly(song: Song): Song {
  const sections = song.sections.flatMap(({ lines }) => {
    const lyrics = lines.flatMap((line): Line[] => {
      if (line.kind === 'empty') return [line];
      if (line.kind !== 'lyrics') return [];
      const lyric = line.segments.map((segment) => segment.lyric).join('');
      return lyric.trim() ? [{ kind: 'lyrics', segments: [{ lyric, chord: null }] }] : [];
    });
    return lyrics.some((line) => line.kind === 'lyrics')
      ? [{ type: 'none' as const, lines: lyrics }]
      : [];
  });
  return { ...song, sections };
}
