'use client';

import {
  LITURGICAL_MOMENTS,
  momentLabels,
  type LiturgicalMoment,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Copy, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { KeySelector } from '../../components/key-selector';
import { Button } from '../../components/ui/button';
import { createItemKey } from './item-key';
import type { SongLookup } from './use-song-details';

const NO_MOMENT = '';

export function SongHeading({ lookup, songId }: { lookup: SongLookup; songId: string }) {
  if (lookup.status === 'loading') return <h3 className="text-lg">Carregando…</h3>;
  if (lookup.status === 'unavailable') {
    return <h3 className="text-lg text-danger">Conteúdo retirado</h3>;
  }
  return (
    <h3 className="text-lg">
      <Link href={`/songs/${songId}`}>{lookup.detail.song.title}</Link>
    </h3>
  );
}

const titleOf = (lookup: SongLookup) =>
  lookup.status === 'ready' ? lookup.detail.song.title : 'música';

interface SetlistItemRowProps {
  readonly item: SetlistItem;
  readonly position: number;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly lookup: SongLookup;
  readonly dispatch: (action: SetlistDraftAction) => void;
}

export function SetlistItemRow(props: SetlistItemRowProps) {
  const { item, position, isFirst, isLast, lookup, dispatch } = props;
  const title = titleOf(lookup);
  const { itemKey } = item;

  return (
    <li className="grid gap-3 py-4 md:grid-cols-[2rem_minmax(0,1fr)_auto] md:items-center">
      <span className="font-serif text-xl text-gold-text" aria-hidden>
        {position}
      </span>
      <div className="grid min-w-0 gap-2">
        <SongHeading lookup={lookup} songId={item.songId} />
        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1.5">
            <span className="text-sm font-semibold" aria-hidden>
              Momento
            </span>
            <select
              aria-label={`Momento de ${title}`}
              value={item.moment ?? NO_MOMENT}
              onChange={(e) =>
                dispatch({
                  type: 'set-moment',
                  itemKey,
                  moment: (e.currentTarget.value || null) as LiturgicalMoment | null,
                })
              }
            >
              <option value={NO_MOMENT}>Sem momento</option>
              {LITURGICAL_MOMENTS.map((moment) => (
                <option key={moment} value={moment}>
                  {momentLabels[moment]}
                </option>
              ))}
            </select>
          </div>
          <KeySelector
            label={`Tom de ${title}`}
            value={item.eventKey}
            onChange={(key) => dispatch({ type: 'set-key', itemKey, key })}
          />
        </div>
      </div>
      <div className="flex gap-1">
        <Button
          variant="ghost"
          className="icon-button"
          aria-label={`Subir ${title}`}
          disabled={isFirst}
          onClick={() => dispatch({ type: 'move', itemKey, offset: -1 })}
        >
          <ArrowUp aria-hidden size={18} />
        </Button>
        <Button
          variant="ghost"
          className="icon-button"
          aria-label={`Descer ${title}`}
          disabled={isLast}
          onClick={() => dispatch({ type: 'move', itemKey, offset: 1 })}
        >
          <ArrowDown aria-hidden size={18} />
        </Button>
        <Button
          variant="ghost"
          className="icon-button"
          aria-label={`Repetir ${title}`}
          onClick={() => dispatch({ type: 'repeat', itemKey, newItemKey: createItemKey() })}
        >
          <Copy aria-hidden size={18} />
        </Button>
        <Button
          variant="ghost"
          className="icon-button"
          aria-label={`Remover ${title}`}
          onClick={() => dispatch({ type: 'remove', itemKey })}
        >
          <Trash2 aria-hidden size={18} />
        </Button>
      </div>
    </li>
  );
}
