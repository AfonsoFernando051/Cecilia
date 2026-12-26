'use client';

import type { Messages } from '@missa/i18n';
import {
  LITURGICAL_MOMENTS,
  type LiturgicalMoment,
  type SetlistDraftAction,
  type SetlistItem,
  type SongVersion,
} from '@missa/domain';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Copy,
  FileMusic,
  LibraryBig,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ActionMenu, ActionMenuItem } from '../../components/action-menu';
import { CapoControl } from '../../components/capo-control';
import { KeyStepper } from '../../components/key-stepper';
import { ListenMenu } from '../../components/listen-menu';
import { Button } from '../../components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '../../components/ui/dialog';
import { SelectField } from '../../components/ui/field';
import {
  publishedSheet,
  songSheets,
  useCreateItemKey,
  useMessages,
  type SongLookup,
} from '@missa/app-core';
import { useSongNavigation } from './song-navigation';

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
  const kind = publishedSheet(lookup.detail, item.songVersionId)?.kind ?? 'complete';
  return (
    <div className="grid min-w-0">
      <Heading className="text-base leading-snug font-bold">
        <Link
          href={destination.path}
          title={destination.hint}
          onClick={(click) => onLeave(destination.path, click)}
          className="inline-flex min-h-6 items-center text-foreground"
        >
          {lookup.detail.song.title}
        </Link>
      </Heading>
      {lookup.detail.song.artist && (
        <p className="truncate text-sm text-muted-foreground">{lookup.detail.song.artist}</p>
      )}
      {/* A completa é o comum; só a outra precisa de aviso (BR58). */}
      {kind !== 'complete' && <p className="rubric">{t.sheets.views[kind]}</p>}
    </div>
  );
}

export const titleOf = (lookup: SongLookup, t: Messages) =>
  lookup.status === 'ready' ? lookup.detail.song.title : t.setlist.unnamedSong;

/** Tom original da versão usada no repertório; sem ela, o próprio tom do evento. */
const originalKeyOf = (lookup: SongLookup, item: SetlistItem) =>
  (lookup.status === 'ready'
    ? publishedSheet(lookup.detail, item.songVersionId)?.originalKey
    : undefined) ?? item.eventKey;

/** O número da música no repertório, em dois dígitos como na folha impressa. */
export function ItemNumber({ position }: { position: number }) {
  return (
    <span aria-hidden className="w-7 shrink-0 font-mono text-sm font-bold text-rubric">
      {String(position).padStart(2, '0')}
    </span>
  );
}

function ChangeSheetDialog({
  sheets,
  item,
  title,
  open,
  onOpenChange,
  dispatch,
}: {
  sheets: readonly SongVersion[];
  item: SetlistItem;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dispatch: (action: SetlistDraftAction) => void;
}) {
  const t = useMessages();
  const choose = (songVersionId: string) => {
    onOpenChange(false);
    if (songVersionId === item.songVersionId) return;
    dispatch({ type: 'set-version', itemKey: item.itemKey, songVersionId });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="text-xl">{t.sheets.changeOf(title)}</DialogTitle>
        <div className="grid gap-2">
          {sheets.map(({ id, kind, originalKey }) => (
            <Button
              key={id}
              variant={id === item.songVersionId ? 'default' : 'outline'}
              aria-pressed={id === item.songVersionId}
              onClick={() => choose(id)}
            >
              {t.sheets.views[kind]} · {t.library.originalKey(originalKey)}
            </Button>
          ))}
        </div>
        <DialogClose asChild>
          <Button variant="ghost">{t.common.cancel}</Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

function ChangeMomentDialog({
  item,
  title,
  open,
  onOpenChange,
  dispatch,
}: {
  item: SetlistItem;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dispatch: (action: SetlistDraftAction) => void;
}) {
  const t = useMessages();
  const [moment, setMoment] = useState<string>(item.moment ?? NO_MOMENT);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={() => setMoment(item.moment ?? NO_MOMENT)}
      >
        <DialogTitle className="text-xl">{t.setlist.changeMomentOf(title)}</DialogTitle>
        <SelectField
          label={t.setlist.moment}
          value={moment}
          onChange={(e) => setMoment(e.currentTarget.value)}
        >
          <option value={NO_MOMENT}>{t.setlist.noMoment}</option>
          {LITURGICAL_MOMENTS.map((option) => (
            <option key={option} value={option}>
              {t.moments[option]}
            </option>
          ))}
        </SelectField>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              onOpenChange(false);
              const next = (moment || null) as LiturgicalMoment | null;
              if (next === item.moment) return;
              // Vai para o fim do novo momento, na ordem da missa.
              dispatch({ type: 'remove', itemKey: item.itemKey });
              dispatch({ type: 'insert-by-moment', item: { ...item, moment: next } });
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
}

/** Uma música do rascunho: ouvir e tom à vista; o resto atrás das reticências. */
export function SetlistItemRow(props: SetlistItemRowProps) {
  const t = useMessages();
  const { item, position, isFirst, isLast, lookup, dispatch, massMoment = false } = props;
  const title = titleOf(lookup, t);
  const { itemKey } = item;
  const createItemKey = useCreateItemKey();
  const { openInLibrary } = useSongNavigation();
  const [changingMoment, setChangingMoment] = useState(false);
  const [changingSheet, setChangingSheet] = useState(false);
  const sheets = lookup.status === 'ready' ? songSheets(lookup.detail) : [];
  const move = massMoment ? 'move-in-moment' : 'move';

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
          {massMoment && (
            <ActionMenuItem
              icon={<ArrowRightLeft aria-hidden />}
              aria-label={t.setlist.changeMomentOf(title)}
              onSelect={() => setChangingMoment(true)}
            >
              {t.setlist.actions.changeMoment}
            </ActionMenuItem>
          )}
          {sheets.length > 1 && (
            <ActionMenuItem
              icon={<FileMusic aria-hidden />}
              aria-label={t.sheets.changeOf(title)}
              onSelect={() => setChangingSheet(true)}
            >
              {t.sheets.change}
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
      {sheets.length > 1 && (
        <ChangeSheetDialog
          sheets={sheets}
          item={item}
          title={title}
          open={changingSheet}
          onOpenChange={setChangingSheet}
          dispatch={dispatch}
        />
      )}
      {massMoment && (
        <ChangeMomentDialog
          item={item}
          title={title}
          open={changingMoment}
          onOpenChange={setChangingMoment}
          dispatch={dispatch}
        />
      )}
    </li>
  );
}
