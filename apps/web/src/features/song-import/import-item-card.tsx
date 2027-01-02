'use client';

import { useMessages, type ImportItem, type SongDraft } from '@missa/app-core';
import { artistCredit, cleanArtistNames } from '@missa/domain';
import Link from 'next/link';
import { useId, useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { Button } from '../../components/ui/button';
import { SongFields } from '../chord-editor/song-fields';
import { ImportNotes } from './import-notes';

interface ImportItemCardProps {
  readonly item: ImportItem;
  /** Durante o envio do lote nada muda. */
  readonly busy: boolean;
  readonly onEdit: (next: Partial<SongDraft>) => void;
  readonly onRemove: () => void;
}

/** Uma música do lote: o que conferir, os campos e a prévia; depois de enviada, só o resultado. */
export function ImportItemCard({ item, busy, onEdit, onRemove }: ImportItemCardProps) {
  const t = useMessages();
  const headingId = useId();
  const { draft, status, songId, failure } = item;
  const title = draft.title.trim() || t.songImport.untitled;
  const artists = artistCredit(cleanArtistNames(draft.artists));

  return (
    <article aria-labelledby={headingId} className="panel grid gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <h3 id={headingId} className="break-words">
            {title}
          </h3>
          <p className="text-sm break-words text-muted-foreground">
            {[artists, t.library.originalKey(draft.originalKey)].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="font-semibold">
            {t.songImport.statuses[status]}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            aria-label={t.songImport.removeNamed(title)}
            onClick={onRemove}
          >
            {t.songImport.remove}
          </Button>
        </div>
      </div>
      {failure && (
        <p role="alert" className="notice notice-danger">
          {failure}
        </p>
      )}
      {songId ? (
        <Link href={`/songs/${songId}`} className="justify-self-start">
          {t.songImport.seeSong}
        </Link>
      ) : (
        <Review item={item} title={title} busy={busy} onEdit={onEdit} />
      )}
    </article>
  );
}

function Review({
  item: { draft, notes, errors },
  title,
  busy,
  onEdit,
}: Pick<ImportItemCardProps, 'item' | 'busy' | 'onEdit'> & { readonly title: string }) {
  const t = useMessages();
  const hasErrors = Object.keys(errors).length > 0;
  const [open, setOpen] = useState(
    draft.title.trim() === '' || cleanArtistNames(draft.artists).length === 0,
  );
  // Com erro, os campos abrem; depois de corrigidos, não se fecham no meio da digitação.
  if (hasErrors && !open) setOpen(true);

  return (
    <>
      <ImportNotes draft={draft} notes={notes} onEdit={onEdit} />
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          {t.songImport.edit}
        </summary>
        <fieldset disabled={busy} className="grid gap-4 pt-2">
          <SongFields isNew draft={draft} errors={errors} onChange={onEdit} />
        </fieldset>
      </details>
      <section
        aria-label={t.songImport.sheetPreview(title)}
        className="rounded-lg border border-border p-4"
      >
        <TransposedChordSheet
          source={draft.chordPro}
          originalKey={draft.originalKey}
          displayKey={draft.originalKey}
        />
      </section>
    </>
  );
}
