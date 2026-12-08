'use client';

import type { Messages } from '@missa/i18n';
import {
  LITURGICAL_MOMENTS,
  type LiturgicalMoment,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { KeyStepper } from '../../components/key-stepper';
import { Button } from '../../components/ui/button';
import { type SongLookup, useCreateItemKey, useMessages } from '@missa/app-core';
import { ListenLinks } from '../../components/listen-links';

const NO_MOMENT = '';

export function SongHeading({
  lookup,
  songId,
  as: Heading = 'h3',
}: {
  lookup: SongLookup;
  songId: string;
  /** `h4` quando o momento do retiro já é o `h3`. */
  as?: 'h3' | 'h4';
}) {
  const t = useMessages();
  if (lookup.status === 'loading')
    return <Heading className="text-lg">{t.setlist.loadingSong}</Heading>;
  if (lookup.status === 'unavailable') {
    return <Heading className="text-lg text-destructive">{t.setlist.withdrawn}</Heading>;
  }
  return (
    <Heading className="text-lg">
      <Link href={`/songs/${songId}`}>{lookup.detail.song.title}</Link>
    </Heading>
  );
}

const titleOf = (lookup: SongLookup, t: Messages) =>
  lookup.status === 'ready' ? lookup.detail.song.title : t.setlist.unnamedSong;

/** Tom original da versão usada no repertório; sem ela, o próprio tom do evento. */
const originalKeyOf = (lookup: SongLookup, item: SetlistItem) =>
  (lookup.status === 'ready'
    ? lookup.detail.versions.find((version) => version.id === item.songVersionId)?.originalKey
    : undefined) ?? item.eventKey;

interface SetlistItemRowProps {
  readonly item: SetlistItem;
  readonly position: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly lookup: SongLookup;
  readonly dispatch: (action: SetlistDraftAction) => void;
  /** No retiro a música já está sob o nome do momento: não há o que escolher. */
  readonly inNamedMoment?: boolean;
}

export function SetlistItemRow(props: SetlistItemRowProps) {
  const t = useMessages();
  const { item, position, isFirst, isLast, lookup, dispatch } = props;
  const title = titleOf(lookup, t);
  const { itemKey } = item;
  const createItemKey = useCreateItemKey();

  return (
    <li className="grid gap-3 py-4 md:grid-cols-[2rem_minmax(0,1fr)_auto] md:items-center">
      <span className="text-xl text-rubric" aria-hidden>
        {position}
      </span>
      <div className="grid min-w-0 gap-2">
        <SongHeading lookup={lookup} songId={item.songId} as={props.inNamedMoment ? 'h4' : 'h3'} />
        {lookup.status === 'ready' && (
          <ListenLinks links={lookup.detail.song.links} songTitle={title} />
        )}
        <div className="flex flex-wrap items-end gap-3">
          {!props.inNamedMoment && (
            <div className="grid gap-1.5">
              <span className="text-sm font-semibold" aria-hidden>
                {t.setlist.moment}{' '}
              </span>
              <select
                aria-label={t.setlist.momentOf(title)}
                value={item.moment ?? NO_MOMENT}
                onChange={(e) =>
                  dispatch({
                    type: 'set-moment',
                    itemKey,
                    moment: (e.currentTarget.value || null) as LiturgicalMoment | null,
                  })
                }
              >
                <option value={NO_MOMENT}>{t.setlist.noMoment}</option>
                {LITURGICAL_MOMENTS.map((moment) => (
                  <option key={moment} value={moment}>
                    {t.moments[moment]}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid gap-1.5">
            <span className="text-sm font-semibold" aria-hidden>
              {t.setlist.key}{' '}
            </span>
            <KeyStepper
              label={t.setlist.keyOf(title)}
              value={item.eventKey}
              originalKey={originalKeyOf(lookup, item)}
              size="compact"
              onChange={(key) => dispatch({ type: 'set-key', itemKey, key })}
            />
          </div>
        </div>
      </div>
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.setlist.moveUp(title)}
          disabled={isFirst}
          onClick={() => dispatch({ type: 'move', itemKey, offset: -1 })}
        >
          <ArrowUp aria-hidden size={18} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.setlist.moveDown(title)}
          disabled={isLast}
          onClick={() => dispatch({ type: 'move', itemKey, offset: 1 })}
        >
          <ArrowDown aria-hidden size={18} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.setlist.repeat(title)}
          onClick={() => dispatch({ type: 'repeat', itemKey, newItemKey: createItemKey() })}
        >
          <Copy aria-hidden size={18} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.setlist.remove(title)}
          onClick={() => dispatch({ type: 'remove', itemKey })}
        >
          <Trash2 aria-hidden size={18} />
        </Button>
      </div>
    </li>
  );
}
