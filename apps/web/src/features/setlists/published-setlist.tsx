'use client';

import { shapeKey } from '@missa/chords';
import {
  groupByMassMoment,
  momentTitle,
  type EventType,
  type SetlistItem,
  type SetlistRevision,
} from '@missa/domain';
import { useId } from 'react';
import { ListenMenu } from '../../components/listen-menu';
import { TeamNoteList } from '../../components/team-note-list';
import { type SongLookup, useMessages, useSongDetails } from '@missa/app-core';
import { ItemNumber, SongHeading, titleOf } from './setlist-item-row';

function PublishedItem({
  item,
  position,
  lookup,
  headingLevel,
  showMoment,
}: {
  item: SetlistItem;
  position: number;
  lookup: SongLookup;
  headingLevel: 'h3' | 'h4';
  /** Fora da missa agrupada, o nome do momento (do retiro) vai junto da música. */
  showMoment: boolean;
}) {
  const t = useMessages();
  const capoSummary = item.capo
    ? t.capo.summary(item.eventKey, item.capo, shapeKey(item.eventKey, item.capo))
    : null;
  const moment = showMoment ? momentTitle(item, t.moments) : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <ItemNumber position={position} />
      <div className="min-w-[10rem] flex-1">
        {moment && <p className="rubric">{moment}</p>}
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
}: {
  title: string;
  items: readonly SetlistItem[];
  firstPosition: number;
  lookup: (songId: string) => SongLookup;
}) {
  const t = useMessages();
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="grid gap-1 py-4">
      <h3 id={titleId} className="rubric">
        {title}
      </h3>
      <ol aria-label={t.setlist.songsOf(title)} className="divided">
        {items.map((item, index) => (
          <PublishedItem
            key={item.itemKey}
            item={item}
            position={firstPosition + index}
            lookup={lookup(item.songId)}
            headingLevel="h4"
            showMoment={false}
          />
        ))}
      </ol>
    </section>
  );
}

/** Leitura da revisão publicada (RF16); na missa, agrupada pelos momentos do rito. */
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
  if (eventType === 'mass' || revision.momentsType === 'mass') {
    const groups = groupByMassMoment(revision.items, []);
    let next = 1;
    return (
      <div className="panel divided px-4">
        {groups.map((group) => {
          const first = next;
          next += group.items.length;
          return (
            <PublishedMoment
              key={group.moment ?? 'none'}
              title={group.moment ? t.moments[group.moment] : t.setlist.noMoment}
              items={group.items}
              firstPosition={first}
              lookup={lookup}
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
          showMoment
        />
      ))}
    </ol>
  );
}
