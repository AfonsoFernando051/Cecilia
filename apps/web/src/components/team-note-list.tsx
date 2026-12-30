'use client';

import { useMessages } from '@missa/app-core';
import { notesForReader, type RosterFunction, type TeamNote } from '@missa/domain';
import { cn } from '../lib/utils';

interface TeamNoteListProps {
  readonly notes: readonly TeamNote[];
  /** O que a pessoa faz na escala: as anotações dela vêm primeiro, em destaque. */
  readonly ownFunctions?: readonly RosterFunction[] | undefined;
  readonly className?: string;
}

/** As orientações da equipe para uma música (BR71). */
export function TeamNoteList({ notes, ownFunctions = [], className }: TeamNoteListProps) {
  const t = useMessages();
  if (notes.length === 0) return null;
  return (
    <ul aria-label={t.notes.team} className={cn('grid gap-1.5 text-sm', className)}>
      {notesForReader(notes, ownFunctions).map(({ audience, text, highlighted }) => (
        <li key={audience} className={highlighted ? 'team-note team-note-own' : 'team-note'}>
          {highlighted && <span className="rubric block">{t.notes.yours}</span>}
          <strong>
            {audience === 'everyone' ? t.notes.everyone : t.roster.functions[audience]}:
          </strong>{' '}
          {text}
        </li>
      ))}
    </ul>
  );
}
