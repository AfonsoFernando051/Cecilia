'use client';

import type { SongDetail } from '@missa/api-client';
import {
  groupByMassMoment,
  LITURGICAL_MOMENTS,
  liturgicalMomentsOf,
  massMoments,
  type LiturgicalDay,
  type LiturgicalMoment,
  type MassMomentGroup,
  type SetlistItem,
} from '@missa/domain';
import { Plus } from 'lucide-react';
import { useId, useState, type ReactElement } from 'react';
import { Button } from '../../components/ui/button';
import { SelectField } from '../../components/ui/field';
import { type SetlistEditorController, type SongLookup, useMessages } from '@missa/app-core';
import { RemoveMoment } from './moment-heading';
import { SetlistItemRow } from './setlist-item-row';
import { SongPicker } from './song-picker';

interface MassMomentsProps {
  readonly editor: SetlistEditorController;
  readonly date: string;
  readonly day: LiturgicalDay | null;
  /** No ensaio, a equipe escolhe os momentos (BR76); na missa, o dia os decide. */
  readonly chosen?: boolean;
  readonly lookup: (songId: string) => SongLookup;
  readonly newItem: (detail: SongDetail, moment: LiturgicalMoment | null) => SetlistItem;
}

/** Repertório da missa em edição, agrupado pelos momentos do rito. */
export function MassMoments(props: MassMomentsProps) {
  const { editor, date, day, lookup, newItem, chosen = false } = props;
  const expected = chosen ? liturgicalMomentsOf(editor.draft.moments) : massMoments(day);
  const groups = groupByMassMoment(editor.draft.items, expected);
  const starts = groups.reduce<number[]>(
    (acc, group, index) => [...acc, (acc[index] ?? 0) + group.items.length],
    [0],
  );
  return (
    <>
      <div className="panel divided px-4">
        {groups.map((group, index) => (
          <MassMoment
            key={group.moment ?? 'none'}
            group={group}
            firstPosition={(starts[index] ?? 0) + 1}
            editor={editor}
            date={date}
            lookup={lookup}
            newItem={newItem}
            chosen={chosen}
          />
        ))}
      </div>
      {chosen && <AddMassMoment editor={editor} present={groups.map(({ moment }) => moment)} />}
    </>
  );
}

function MassMoment({
  group,
  firstPosition,
  editor,
  date,
  lookup,
  newItem,
  chosen = false,
}: Omit<MassMomentsProps, 'day'> & { group: MassMomentGroup; firstPosition: number }) {
  const t = useMessages();
  const titleId = useId();
  const { moment, items } = group;
  const name = moment ? t.moments[moment] : t.setlist.noMoment;
  const picker = (trigger: ReactElement) =>
    moment && (
      <SongPicker
        date={date}
        moment={moment}
        onPick={(detail) =>
          editor.dispatch({ type: 'insert-by-moment', item: newItem(detail, moment) })
        }
        trigger={trigger}
      />
    );

  return (
    <section aria-labelledby={titleId} className="grid gap-1 py-4">
      <div className="flex items-center justify-between gap-2">
        <h3 id={titleId} className="rubric">
          {name}
        </h3>
        <div className="flex gap-1">
          {items.length > 0 &&
            picker(
              <Button variant="ghost" size="icon-sm" aria-label={t.setlist.addSongTo(name)}>
                <Plus aria-hidden />
              </Button>,
            )}
          {chosen && moment && (
            <RemoveMoment
              name={name}
              songs={items.length}
              onRemove={(keepSongs) =>
                editor.dispatch({ type: 'remove-moment', momentName: moment, keepSongs })
              }
            />
          )}
        </div>
      </div>
      {items.length > 0 ? (
        <ol aria-label={t.setlist.songsOf(name)} className="divided">
          {items.map((item, index) => (
            <SetlistItemRow
              key={item.itemKey}
              item={item}
              position={firstPosition + index}
              isFirst={index === 0}
              isLast={index === items.length - 1}
              lookup={lookup(item.songId)}
              dispatch={editor.dispatch}
              headingLevel="h4"
              massMoment
            />
          ))}
        </ol>
      ) : (
        picker(
          <Button variant="link" size="sm" className="justify-self-start px-0">
            <Plus aria-hidden className="size-4" />
            {t.setlist.addSongTo(name)}
          </Button>,
        )
      )}
    </section>
  );
}

/** Os momentos do rito que o ensaio ainda não tem. */
function AddMassMoment({
  editor,
  present,
}: {
  editor: SetlistEditorController;
  present: readonly (LiturgicalMoment | null)[];
}) {
  const t = useMessages();
  const missing = LITURGICAL_MOMENTS.filter((moment) => !present.includes(moment));
  const [picked, setPicked] = useState<string>('');
  // O escolhido pode já ter entrado: volta ao primeiro que falta.
  const [moment = missing[0]] = missing.filter((option) => option === picked);
  if (!moment) return null;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <SelectField
        label={t.setlist.massMomentToAdd}
        value={moment}
        onChange={(event) => setPicked(event.currentTarget.value)}
      >
        {missing.map((option) => (
          <option key={option} value={option}>
            {t.moments[option]}
          </option>
        ))}
      </SelectField>
      <Button
        variant="outline"
        onClick={() => editor.dispatch({ type: 'add-moment', momentName: moment })}
      >
        <Plus aria-hidden size={18} />
        {t.setlist.addMoment}
      </Button>
    </div>
  );
}
