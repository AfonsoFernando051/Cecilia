'use client';

import { shapeKey } from '@missa/chords';
import {
  groupByMassMoment,
  groupByMoment,
  type EventType,
  type SetlistItem,
  type SetlistRevision,
} from '@missa/domain';
import { useId } from 'react';
import { ListenMenu } from '../../components/listen-menu';
import { TeamNoteList } from '../../components/team-note-list';
import { type SongLookup, useMessages, useSongDetails } from '@missa/app-core';
import { PlayMoment } from './play-moment';
import { ItemNumber, SongHeading, titleOf } from './setlist-item-row';

function PublishedItem({
  item,
  position,
  lookup,
  headingLevel,
}: {
  item: SetlistItem;
  position: number;
  lookup: SongLookup;
  headingLevel: 'h3' | 'h4';
}) {
  const t = useMessages();
  const capoSummary = item.capo
    ? t.capo.summary(item.eventKey, item.capo, shapeKey(item.eventKey, item.capo))
    : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <ItemNumber position={position} />
      <div className="min-w-[10rem] flex-1">
        <SongHeading lookup={lookup} item={item} as={headingLevel} />
      </div>
      <div className="ms-10 flex flex-wrap items-center gap-3 sm:ms-0">
        {lookup.status === 'ready' && (
          <ListenMenu links={lookup.detail.song.links} songTitle={titleOf(lookup, t)} />
        )}
        <span className="font-mono font-bold text-chord">
          {capoSummary ?? (
            <>
              <span className="sr-only">{t.setlist.key} </span>
              {item.eventKey}
            </>
          )}
        </span>
      </div>
      <TeamNoteList notes={item.notes ?? []} className="ms-10 basis-full" />
    </li>
  );
}

function PublishedMoment({
  title,
  items,
  firstPosition,
  lookup,
  playable = false,
}: {
  title: string;
  items: readonly SetlistItem[];
  firstPosition: number;
  lookup: (songId: string) => SongLookup;
  /** Momento com nome livre, que se toca sozinho (BR82). */
  playable?: boolean;
}) {
  const t = useMessages();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="grid gap-1 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="rubric">
          {title}
        </h3>
        {playable && <PlayMoment name={title} items={items} />}
      </div>
      <ol aria-label={t.setlist.songsOf(title)} className="divided">
        {items.map((item, index) => (
          <PublishedItem
            key={item.itemKey}
            item={item}
            position={firstPosition + index}
            lookup={lookup(item.songId)}
            headingLevel="h4"
          />
        ))}
      </ol>
    </section>
  );
}

/** Leitura da revisão publicada (RF16); agrupada pelos momentos do rito ou com nome livre. */
export function PublishedSetlist({
  revision,
  eventType,
}: {
  revision: SetlistRevision;
  eventType: EventType;
}) {
  const t = useMessages();
  const lookup = useSongDetails(revision.items.map((item) => item.songId));
  // O ensaio com momentos da missa se lê como a missa (BR76).
  const rite = eventType === 'mass' || revision.momentsType === 'mass';
  const groups = rite
    ? groupByMassMoment(revision.items, []).map(({ moment, items }) => ({
        title: moment && t.moments[moment],
        items,
      }))
    : groupByMoment(revision.items).map(({ momentName, items }) => ({ title: momentName, items }));
  if (rite || groups.some(({ title }) => title !== null)) {
    let next = 1;
    return (
      <div className="panel divided px-4">
        {groups.map(({ title, items }) => {
          const first = next;
          next += items.length;
          return (
            <PublishedMoment
              key={first}
              title={title ?? t.setlist.noMoment}
              items={items}
              firstPosition={first}
              lookup={lookup}
              playable={!rite && title !== null}
            />
          );
        })}
      </div>
    );
  }
  return (
    <ol aria-label={t.setlist.title} className="panel divided px-4">
      {revision.items.map((item, index) => (
        <PublishedItem
          key={item.itemKey}
          item={item}
          position={index + 1}
          lookup={lookup(item.songId)}
          headingLevel="h3"
        />
      ))}
    </ol>
  );
}
