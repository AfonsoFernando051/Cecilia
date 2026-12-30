'use client';

import type { Messages } from '@missa/i18n';
import {
  LITURGICAL_MOMENTS,
  liturgicalMomentsOf,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Copy,
  LibraryBig,
  NotebookPen,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ActionMenu, ActionMenuItem } from '../../components/action-menu';
import { CapoControl } from '../../components/capo-control';
import { KeyStepper } from '../../components/key-stepper';
import { ListenMenu } from '../../components/listen-menu';
import { TeamNoteList } from '../../components/team-note-list';
import { Button } from '../../components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../../components/ui/dialog';
import { SelectField } from '../../components/ui/field';
import { type SongLookup, useCreateItemKey, useMessages } from '@missa/app-core';
import { ASKS_ON_ITS_OWN } from './leave-guard';
import { useSongNavigation } from './song-navigation';
import { TeamNotesDialog } from './team-notes-dialog';

const NO_MOMENT = '';

/** O título leva ao modo músico do evento, naquela música (RF46). */
export function SongHeading({
  lookup,
  item,
  as: Heading = 'h3',
}: {
  lookup: SongLookup;
  item: SetlistItem;
  /** `h4` quando o momento (da missa ou do retiro) já é o `h3`. */
  as?: 'h3' | 'h4';
}) {
  const t = useMessages();
  const { destinationOf, onLeave } = useSongNavigation();
  if (lookup.status === 'loading')
    return <Heading className="text-base">{t.setlist.loadingSong}</Heading>;
  if (lookup.status === 'unavailable') {
    return <Heading className="text-base text-destructive">{t.setlist.withdrawn}</Heading>;
  }
  const destination = destinationOf(item);
  return (
    <div className="grid min-w-0">
      <Heading className="text-base leading-snug font-bold">
        <Link
          href={destination.path}
          title={destination.hint}
          {...ASKS_ON_ITS_OWN}
          onClick={(click) => onLeave(destination.path, click)}
          className="inline-flex min-h-6 items-center text-foreground"
        >
          {lookup.detail.song.title}
        </Link>
      </Heading>
      {lookup.detail.song.artist && (
        <p className="truncate text-sm text-muted-foreground">{lookup.detail.song.artist}</p>
      )}
    </div>
  );
}

export const titleOf = (lookup: SongLookup, t: Messages) =>
  lookup.status === 'ready' ? lookup.detail.song.title : t.setlist.unnamedSong;

/** Tom original da versão usada no repertório; sem ela, o próprio tom do evento. */
const originalKeyOf = (lookup: SongLookup, item: SetlistItem) =>
  (lookup.status === 'ready'
    ? lookup.detail.versions.find((version) => version.id === item.songVersionId)?.originalKey
    : undefined) ?? item.eventKey;

/** O número da música no repertório, em dois dígitos como na folha impressa. */
export function ItemNumber({ position }: { position: number }) {
  return (
    <span aria-hidden className="w-7 shrink-0 font-mono text-sm font-bold text-rubric">
      {String(position).padStart(2, '0')}
    </span>
  );
}

interface MomentOption {
  readonly value: string;
  readonly label: string;
}

function ChangeMomentDialog({
  title,
  current,
  options,
  open,
  onOpenChange,
  onChange,
}: {
  title: string;
  /** O momento atual; vazio quando não há. */
  current: string;
  options: readonly MomentOption[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChange: (moment: string | null) => void;
}) {
  const t = useMessages();
  const [moment, setMoment] = useState(current);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} onOpenAutoFocus={() => setMoment(current)}>
        <DialogTitle className="text-xl">{t.setlist.changeMomentOf(title)}</DialogTitle>
        <SelectField
          label={t.setlist.moment}
          value={moment}
          onChange={(e) => setMoment(e.currentTarget.value)}
        >
          <option value={NO_MOMENT}>{t.setlist.noMoment}</option>
          {options.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              onOpenChange(false);
              if (moment !== current) onChange(moment || null);
            }}
          >
            {t.setlist.actions.changeMoment}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">{t.common.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface SetlistItemRowProps {
  readonly item: SetlistItem;
  readonly position: number;
  /** Primeira ou última do seu momento (ou da lista livre). */
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly lookup: SongLookup;
  readonly dispatch: (action: SetlistDraftAction) => void;
  /** `h4` quando o momento já é o `h3`. */
  readonly headingLevel: 'h3' | 'h4';
  /** Na missa: subir e descer ficam dentro do momento, que pode ser trocado. */
  readonly massMoment?: boolean;
  /** Os momentos de nome livre para onde a música pode ir. */
  readonly namedMoments?: readonly string[];
}

/** Uma música do rascunho: ouvir e tom à vista; o resto atrás das reticências. */
export function SetlistItemRow(props: SetlistItemRowProps) {
  const t = useMessages();
  const { item, position, isFirst, isLast, lookup, dispatch, massMoment = false } = props;
  const { namedMoments = [] } = props;
  const title = titleOf(lookup, t);
  const { itemKey } = item;
  const createItemKey = useCreateItemKey();
  const { openInLibrary } = useSongNavigation();
  const [changingMoment, setChangingMoment] = useState(false);
  const [writingNotes, setWritingNotes] = useState(false);
  const notes = item.notes ?? [];
  const move = massMoment ? 'move-in-moment' : 'move';
  const momentOptions = massMoment
    ? LITURGICAL_MOMENTS.map((value) => ({ value, label: t.moments[value] }))
    : namedMoments.map((value) => ({ value, label: value }));
  const changeMoment = (next: string | null) => {
    if (!massMoment) return dispatch({ type: 'move-to-moment', itemKey, momentName: next });
    const [moment = null] = liturgicalMomentsOf(next ? [next] : []);
    // Vai para o fim do novo momento, na ordem da missa.
    dispatch({ type: 'remove', itemKey });
    dispatch({ type: 'insert-by-moment', item: { ...item, moment } });
  };

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <ItemNumber position={position} />
      <div className="min-w-[10rem] flex-1">
        <SongHeading lookup={lookup} item={item} as={props.headingLevel} />
      </div>
      <div className="ms-10 flex flex-wrap items-center gap-2 sm:ms-0">
        {lookup.status === 'ready' && (
          <ListenMenu links={lookup.detail.song.links} songTitle={title} />
        )}
        <KeyStepper
          label={t.setlist.keyOf(title)}
          value={item.eventKey}
          originalKey={originalKeyOf(lookup, item)}
          size="compact"
          onChange={(key) => dispatch({ type: 'set-key', itemKey, key })}
        />
        <CapoControl
          accessibleLabel={t.setlist.capoOf(title)}
          variant="chip"
          soundKey={item.eventKey}
          value={item.capo ?? 0}
          onChange={(capo) => dispatch({ type: 'set-capo', itemKey, capo })}
        />
        <ActionMenu label={t.setlist.itemActions(title)}>
          <ActionMenuItem
            icon={<NotebookPen aria-hidden />}
            aria-label={t.notes.teamOf(title)}
            onSelect={() => setWritingNotes(true)}
          >
            {t.notes.action}
          </ActionMenuItem>
          <ActionMenuItem
            icon={<ArrowUp aria-hidden />}
            aria-label={t.setlist.moveUp(title)}
            disabled={isFirst}
            onSelect={() => dispatch({ type: move, itemKey, offset: -1 })}
          >
            {t.setlist.actions.moveUp}
          </ActionMenuItem>
          <ActionMenuItem
            icon={<ArrowDown aria-hidden />}
            aria-label={t.setlist.moveDown(title)}
            disabled={isLast}
            onSelect={() => dispatch({ type: move, itemKey, offset: 1 })}
          >
            {t.setlist.actions.moveDown}
          </ActionMenuItem>
          <ActionMenuItem
            icon={<Copy aria-hidden />}
            aria-label={t.setlist.repeat(title)}
            onSelect={() => dispatch({ type: 'repeat', itemKey, newItemKey: createItemKey() })}
          >
            {t.setlist.actions.repeat}
          </ActionMenuItem>
          {momentOptions.length > 0 && (
            <ActionMenuItem
              icon={<ArrowRightLeft aria-hidden />}
              aria-label={t.setlist.changeMomentOf(title)}
              onSelect={() => setChangingMoment(true)}
            >
              {t.setlist.actions.changeMoment}
            </ActionMenuItem>
          )}
          {lookup.status === 'ready' && (
            <ActionMenuItem
              icon={<LibraryBig aria-hidden />}
              aria-label={t.setlist.openInLibrary(title)}
              onSelect={() => openInLibrary(item)}
            >
              {t.setlist.actions.openInLibrary}
            </ActionMenuItem>
          )}
          <ActionMenuItem
            icon={<Trash2 aria-hidden />}
            tone="danger"
            aria-label={t.setlist.remove(title)}
            onSelect={() => dispatch({ type: 'remove', itemKey })}
          >
            {t.setlist.actions.remove}
          </ActionMenuItem>
        </ActionMenu>
      </div>
      <TeamNoteList notes={notes} className="ms-10 basis-full" />
      {writingNotes && (
        <TeamNotesDialog
          title={title}
          notes={notes}
          onChange={(audience, text) => dispatch({ type: 'set-note', itemKey, audience, text })}
          onClose={() => setWritingNotes(false)}
        />
      )}
      {momentOptions.length > 0 && (
        <ChangeMomentDialog
          title={title}
          current={(massMoment ? item.moment : item.momentName) ?? NO_MOMENT}
          options={momentOptions}
          open={changingMoment}
          onOpenChange={setChangingMoment}
          onChange={changeMoment}
        />
      )}
    </li>
  );
}
