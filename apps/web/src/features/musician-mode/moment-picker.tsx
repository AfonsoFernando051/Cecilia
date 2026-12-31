'use client';

import { useMessages, type SetlistNavigation } from '@missa/app-core';
import { momentTitle } from '@missa/domain';
import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { useStagePanel } from './use-stage-panel';

interface MomentPickerProps {
  readonly navigation: SetlistNavigation;
  readonly songs: readonly { readonly itemKey: string; readonly songTitle: string }[];
}

/**
 * A posição e o momento, no cabeçalho, que abrem a escolha do que tocar (BR82): o repertório todo
 * ou um momento. O momento da música em tela mostra as músicas dele, para ir direto a uma.
 */
export function MomentPicker({ navigation, songs }: MomentPickerProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const panel = useStagePanel({ open, onOpenChange: setOpen });
  const { moments, momentIndex, momentOnly, index } = navigation;
  const titleOf = (moment: (typeof moments)[number]) =>
    momentTitle(moment, t.moments) ?? t.setlist.noMoment;
  const current = moments[momentIndex];
  const choose = (action: () => void) => () => {
    action();
    setOpen(false);
  };

  return (
    <div ref={panel.root} className="relative min-w-0" onKeyDown={panel.onKeyDown}>
      <Button
        {...panel.trigger}
        variant="ghost"
        className="max-w-full justify-start gap-1.5 px-2 text-sm font-normal text-muted-foreground"
      >
        <span className="min-w-0 truncate" aria-live="polite">
          <strong className="text-foreground">
            {t.musician.position(navigation.position, navigation.total)}
          </strong>
          {current && (
            <>
              {' · '}
              <span>{titleOf(current)}</span>
            </>
          )}
        </span>
        <span className="sr-only">. {t.musician.choosePlayed}</span>
        <ChevronDown aria-hidden size={16} className="shrink-0" />
      </Button>
      {open && (
        <div
          id={panel.panelId}
          role="group"
          aria-label={t.musician.choosePlayed}
          className="stage-drop stage-drop-start grid gap-1"
        >
          <Choice
            label={t.musician.wholeSetlist}
            count={songs.length}
            chosen={!momentOnly}
            onChoose={choose(navigation.playAll)}
          />
          <p className="rubric mt-2">{t.musician.onlyOneMoment}</p>
          {moments.map((moment, position) => (
            <div key={moment.start}>
              <Choice
                label={titleOf(moment)}
                count={moment.length}
                chosen={momentOnly && position === momentIndex}
                onChoose={choose(() => navigation.playMoment(position))}
              />
              {position === momentIndex && moment.length > 1 && (
                <ol
                  aria-label={t.setlist.songsOf(titleOf(moment))}
                  className="ms-3 border-s border-border ps-2"
                >
                  {songs
                    .slice(moment.start, moment.start + moment.length)
                    .map(({ itemKey, songTitle }, offset) => {
                      const here = moment.start + offset === index;
                      return (
                        <li key={itemKey}>
                          <button
                            type="button"
                            aria-current={here || undefined}
                            className={cn(
                              'min-h-11 w-full cursor-pointer rounded-md px-2 text-start text-sm',
                              here ? 'font-bold text-foreground' : 'text-muted-foreground',
                            )}
                            onClick={choose(() => navigation.goTo(moment.start + offset))}
                          >
                            {songTitle}
                          </button>
                        </li>
                      );
                    })}
                </ol>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Choice({
  label,
  count,
  chosen,
  onChoose,
}: {
  readonly label: string;
  readonly count: number;
  readonly chosen: boolean;
  readonly onChoose: () => void;
}) {
  const t = useMessages();
  return (
    <button
      type="button"
      aria-pressed={chosen}
      className={cn(
        'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-2 text-start',
        chosen && 'bg-secondary font-semibold',
      )}
      onClick={onChoose}
    >
      <span className="min-w-0 flex-1">{label}</span>
      <span className="shrink-0 text-sm font-normal text-muted-foreground">
        {t.musician.songCount(count)}
      </span>
      <Check
        aria-hidden
        size={18}
        className={cn('shrink-0 text-primary', !chosen && 'invisible')}
      />
    </button>
  );
}
