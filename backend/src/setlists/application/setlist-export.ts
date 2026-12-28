import type { SetlistExportContent, SetlistExportSource } from '@missa/api-client';
import {
  shapeKey,
  parseChordPro,
  parseKey,
  transposeSong,
  type Line,
  type Song,
} from '@missa/chords';
import {
  hasSavedSetlistDraft,
  seriesIdOf,
  type MinistryEvent,
  type SetlistItem,
} from '@missa/domain';
import type { Transactions } from '../../kernel/application/ports';
import { ApplicationError } from '../../kernel/application/errors';
import type { EventLookup, MinistryAuthorization, SetlistRepository } from './ports';

interface ExportedVersion {
  readonly songTitle: string;
  readonly originalKey: string;
  readonly chordPro: string;
}

interface ExportCatalog {
  contents(ids: readonly string[]): Promise<ReadonlyMap<string, ExportedVersion>>;
}

export interface SetlistExportItem {
  readonly item: SetlistItem;
  readonly title: string | null;
  readonly key: string | null;
  readonly usesOriginalKey: boolean;
  readonly song: Song | null;
}

export interface SetlistExportDocument {
  readonly event: MinistryEvent;
  /** Com cifra ou só a letra: o PDF desenha o que vier, os slides se organizam por ele. */
  readonly content: SetlistExportContent;
  readonly revision: number | null;
  readonly items: readonly SetlistExportItem[];
}

interface SetlistExportDependencies {
  readonly setlists: Pick<SetlistRepository, 'readDraft' | 'latestRevision'>;
  readonly events: Pick<EventLookup, 'open'>;
  readonly access: Pick<MinistryAuthorization, 'requireCapability'>;
  readonly catalog: ExportCatalog;
  readonly transactions: Transactions;
}

export class SetlistExport {
  constructor(private readonly deps: SetlistExportDependencies) {}

  async prepare(
    userId: string,
    eventId: string,
    source: SetlistExportSource,
    format: SetlistExportContent = 'chords',
  ): Promise<SetlistExportDocument> {
    const { event, snapshot } = await this.deps.transactions.run(async () => {
      const { event } = await this.deps.events.open(userId, eventId, 'read');
      return { event, snapshot: await this.snapshot(userId, event, source) };
    });
    if (!snapshot) throw new ApplicationError('not-found', 'setlist-export-empty');
    const versions = await this.deps.catalog.contents(
      snapshot.items.map((item) => item.songVersionId),
    );
    return {
      event,
      content: format,
      revision: snapshot.revision,
      items: snapshot.items.map((item) =>
        prepareItem(item, versions.get(item.songVersionId), format),
      ),
    };
  }

  private async snapshot(userId: string, event: MinistryEvent, source: SetlistExportSource) {
    const setlistId = seriesIdOf(event);
    if (source === 'draft') {
      await this.deps.access.requireCapability(userId, event.ministryId, 'manage_setlists');
      const { draft, draftVersion } = await this.deps.setlists.readDraft(setlistId, true);
      if (!hasSavedSetlistDraft(draft, draftVersion)) return null;
      return { items: draft.items, revision: null };
    }
    const published = await this.deps.setlists.latestRevision(setlistId);
    return published && { items: published.items, revision: published.number };
  }
}

function prepareItem(
  item: SetlistItem,
  content: ExportedVersion | undefined,
  format: SetlistExportContent,
): SetlistExportItem {
  const title = content?.songTitle ?? null;
  // Música retirada do catálogo: só o item, sem letra nem cifra.
  if (!content) return { item, title, key: null, usesOriginalKey: false, song: null };
  const song = parseChordPro(content.chordPro);
  if (format === 'lyrics') {
    return { item, title, key: null, usesOriginalKey: false, song: lyricsOnly(song) };
  }
  const from = parseKey(content.originalKey);
  const to = parseKey(shapeKey(item.eventKey, item.capo ?? 0));
  const canUseEventKey = from && to;
  const key = canUseEventKey ? item.eventKey : content.originalKey;
  return {
    item,
    title,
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
