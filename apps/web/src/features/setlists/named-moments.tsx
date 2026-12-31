'use client';

import { useMessages, useNewMoment } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import {
  draftMoments,
  MOMENT_NAME_MAX_LENGTH,
  type MomentGroup,
  type NamedMomentsEvent,
  type SetlistItem,
} from '@missa/domain';
import { Plus } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import { MomentHeading } from './moment-heading';
import { PlayMoment } from './play-moment';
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
  const names = groups.flatMap(({ momentName }) => momentName ?? []);
  const newMoment = useNewMoment(editor);
  const { typed } = newMoment;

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
          names={names}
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
          value={newMoment.name}
          error={newMoment.error}
          onChange={(e) => newMoment.change(e.currentTarget.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={!typed} onClick={newMoment.add}>
            <Plus aria-hidden size={18} />
            {t.setlist.addMoment}
          </Button>
          <SongPicker
            date={date}
            moment={null}
            momentName={typed}
            onPick={(detail) => {
              add(typed)(detail);
              newMoment.clear();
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
  /** Todos os momentos, para mover uma música entre eles. */
  readonly names: readonly string[];
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onPick: (momentName: string) => (detail: SongDetail) => void;
}

function Moment({ group, names, isFirst, isLast, onPick, editor, date, lookup }: MomentProps) {
  const t = useMessages();
  const { momentName } = group;
  const titleId = useId();
  const title = momentName ?? t.setlist.noMoment;
  const position = (item: SetlistItem) => editor.draft.items.indexOf(item) + 1;

  return (
    <section className="panel grid gap-2 p-4" aria-labelledby={titleId}>
      <MomentHeading
        momentName={momentName}
        titleId={titleId}
        songs={group.items.length}
        isFirst={isFirst}
        isLast={isLast}
        editor={editor}
        action={<PlayMoment name={title} items={group.items} />}
      />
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
              namedMoments={names}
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
