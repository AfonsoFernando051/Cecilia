'use client';

import { useMessages } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import {
  draftMoments,
  hasMoment,
  MOMENT_NAME_MAX_LENGTH,
  momentKey,
  normalizeMomentName,
  type MomentGroup,
  type NamedMomentsEvent,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import { SetlistItemRow } from './setlist-item-row';
import { SongPicker } from './song-picker';

interface NamedMomentsProps {
  readonly eventType: NamedMomentsEvent;
  readonly editor: SetlistEditorController;
  readonly date: string;
  readonly lookup: (songId: string) => SongLookup;
  readonly newItem: (detail: SongDetail) => SetlistItem;
}

/** Momentos com nome livre, cada um com quantas músicas precisar (ADR-025). */
export function NamedMoments(props: NamedMomentsProps) {
  const t = useMessages();
  const { eventType, editor, date, newItem } = props;
  const groups = draftMoments(editor.draft);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const typed = normalizeMomentName(name);
  const changeName = (next: string) => {
    setName(next);
    setError(null);
  };
  const addEmpty = () => {
    if (hasMoment(editor.draft, typed)) return setError(t.setlist.momentNameTaken);
    editor.dispatch({ type: 'add-moment', momentName: typed });
    changeName('');
  };

  const add = (momentName: string) => (detail: SongDetail) =>
    editor.dispatch({
      type: 'add-to-named-moment',
      item: { ...newItem(detail), momentName },
    });

  return (
    <div className="grid gap-4">
      {groups.map((group, index) => (
        <Moment
          key={group.momentName ?? group.items[0]?.itemKey}
          {...props}
          group={group}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
          onPick={add}
        />
      ))}
      <section className="grid justify-items-start gap-2" aria-label={t.setlist.newMoment}>
        <TextField
          label={t.setlist.newMomentName}
          placeholder={t.setlist.newMomentExample[eventType]}
          maxLength={MOMENT_NAME_MAX_LENGTH}
          value={name}
          error={error}
          onChange={(e) => changeName(e.currentTarget.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!typed} onClick={addEmpty}>
            <Plus aria-hidden size={18} />
            {t.setlist.addMoment}
          </Button>
          <SongPicker
            date={date}
            moment={null}
            momentName={typed}
            onPick={(detail) => {
              add(typed)(detail);
              changeName('');
            }}
            trigger={
              <Button variant="outline" disabled={!typed}>
                <Plus aria-hidden size={18} />
                {t.setlist.chooseFirstSong}
              </Button>
            }
          />
        </div>
      </section>
    </div>
  );
}

interface MomentProps extends NamedMomentsProps {
  readonly group: MomentGroup;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onPick: (momentName: string) => (detail: SongDetail) => void;
}

function Moment({ group, isFirst, isLast, onPick, editor, date, lookup }: MomentProps) {
  const t = useMessages();
  const { momentName } = group;
  const [renaming, setRenaming] = useState(false);
  const titleId = useId();
  const title = momentName ?? t.setlist.noMoment;
  const position = (item: SetlistItem) => editor.draft.items.indexOf(item) + 1;

  return (
    <section className="panel grid gap-2 p-4" aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="rubric">
          {title}
        </h3>
        {momentName !== null && (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.setlist.renameMoment(momentName)}
              onClick={() => setRenaming(true)}
            >
              <Pencil aria-hidden size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.setlist.moveMomentUp(momentName)}
              disabled={isFirst}
              onClick={() => editor.dispatch({ type: 'move-moment', momentName, offset: -1 })}
            >
              <ArrowUp aria-hidden size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.setlist.moveMomentDown(momentName)}
              disabled={isLast}
              onClick={() => editor.dispatch({ type: 'move-moment', momentName, offset: 1 })}
            >
              <ArrowDown aria-hidden size={18} />
            </Button>
            <RemoveMoment
              momentName={momentName}
              songs={group.items.length}
              onRemove={() => editor.dispatch({ type: 'remove-moment', momentName })}
            />
          </div>
        )}
      </div>
      {renaming && momentName !== null && (
        <RenameMoment momentName={momentName} editor={editor} onClose={() => setRenaming(false)} />
      )}
      {group.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.setlist.emptyMoment}</p>
      ) : (
        <ol aria-label={t.setlist.songsOf(title)} className="divided">
          {group.items.map((item, index) => (
            <SetlistItemRow
              key={item.itemKey}
              item={item}
              position={position(item)}
              isFirst={index === 0}
              isLast={index === group.items.length - 1}
              lookup={lookup(item.songId)}
              dispatch={editor.dispatch}
              headingLevel="h4"
            />
          ))}
        </ol>
      )}
      {momentName !== null && (
        <SongPicker
          date={date}
          moment={null}
          momentName={momentName}
          onPick={onPick(momentName)}
          trigger={
            <Button
              variant="outline"
              size="sm"
              className="justify-self-start"
              aria-label={t.setlist.addSongTo(momentName)}
            >
              <Plus aria-hidden size={16} />
              {t.setlist.addSong}
            </Button>
          }
        />
      )}
    </section>
  );
}

/** Com músicas, pergunta antes: elas saem junto com o momento. */
function RemoveMoment({
  momentName,
  songs,
  onRemove,
}: {
  momentName: string;
  songs: number;
  onRemove: () => void;
}) {
  const t = useMessages();
  const label = t.setlist.removeMoment(momentName);
  const icon = <Trash2 aria-hidden size={18} />;
  if (songs === 0) {
    return (
      <Button variant="ghost" size="icon" aria-label={label} onClick={onRemove}>
        {icon}
      </Button>
    );
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label}>
          {icon}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{label}</DialogTitle>
        <DialogDescription>{t.setlist.removeMomentSongs(songs)}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <DialogClose asChild>
            <Button variant="destructive" onClick={onRemove}>
              {t.setlist.actions.remove}
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="outline">{t.common.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RenameMoment({
  momentName,
  editor,
  onClose,
}: {
  momentName: string;
  editor: SetlistEditorController;
  onClose: () => void;
}) {
  const t = useMessages();
  const [name, setName] = useState(momentName);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const key = momentKey(normalizeMomentName(name));
    if (!key) return setError(t.setlist.missingMomentName);
    const taken = key !== momentKey(momentName) && hasMoment(editor.draft, name);
    if (taken) return setError(t.setlist.momentNameTaken);
    editor.dispatch({ type: 'rename-moment', from: momentName, to: name });
    onClose();
  };

  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={submit} noValidate>
      <TextField
        label={t.setlist.newNameOf(momentName)}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        error={error}
        onChange={(e) => setName(e.currentTarget.value)}
      />
      <Button type="submit" size="sm">
        {t.setlist.saveName}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={onClose}>
        {t.common.cancel}
      </Button>
    </form>
  );
}
