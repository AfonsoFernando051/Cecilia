'use client';

import { useMessages } from '@missa/app-core';
import type { TeamNote } from '@missa/domain';
import { cn } from '../lib/utils';

interface TeamNoteListProps {
  readonly notes: readonly TeamNote[];
  readonly className?: string;
}

/** As orientações da equipe para uma música (BR71), na página do evento. */
export function TeamNoteList({ notes, className }: TeamNoteListProps) {
  const t = useMessages();
  if (notes.length === 0) return null;
  return (
    <ul aria-label={t.notes.team} className={cn('grid gap-1.5 text-sm', className)}>
      {notes.map(({ audience, text }) => (
        <li key={audience} className="team-note">
          <strong>
            {audience === 'everyone' ? t.notes.everyone : t.roster.functions[audience]}:
          </strong>{' '}
          {text}
        </li>
      ))}
    </ul>
  );
}
