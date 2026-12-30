'use client';

import { useMessages, usePersonalNote } from '@missa/app-core';
import { foldNotes, type ReaderNote, type RosterFunction, type TeamNote } from '@missa/domain';
import { useId, useState } from 'react';
import { Button } from '../../components/ui/button';

interface SongNotesProps {
  readonly notes?: readonly TeamNote[] | undefined;
  /** O que a pessoa faz na escala: a anotação dela fica à vista. */
  readonly ownFunctions?: readonly RosterFunction[] | undefined;
  readonly songId: string | undefined;
  /** O lembrete que veio na cópia do aparelho, para ler sem rede. */
  readonly kept?: string | undefined;
}

/**
 * O que ler antes de tocar (BR71, BR72): à vista, a anotação para a pessoa; as outras e o
 * lembrete dela abrem a pedido, para a cifra começar perto do topo.
 */
export function SongNotes({ notes = [], ownFunctions = [], songId, kept }: SongNotesProps) {
  const t = useMessages().notes;
  const personal = usePersonalNote(songId, kept).text;
  const [unfolded, setUnfolded] = useState(false);
  const moreId = useId();
  const { shown, folded } = foldNotes(notes, ownFunctions);
  // Sozinho, o lembrete é o que há para ler: não fica atrás de um botão.
  const alone = shown.length === 0;
  const hidden = alone ? 0 : folded.length + (personal ? 1 : 0);
  if (alone && !personal) return null;

  return (
    <div className="flex items-start gap-2 rounded-xl bg-card py-1 ps-3 pe-1 text-[15px]">
      <div id={moreId} className="grid min-w-0 flex-1 gap-1.5 py-2">
        {!alone && (
          <ul aria-label={t.team} className="grid gap-1.5">
            {[...shown, ...(unfolded ? folded : [])].map((note) => (
              <NoteItem key={note.audience} note={note} />
            ))}
          </ul>
        )}
        {personal && (alone || unfolded) && (
          <p className="whitespace-pre-line wrap-anywhere">
            <strong>{t.personal}:</strong> <span>{personal}</span>
          </p>
        )}
      </div>
      {hidden > 0 && (
        <Button
          variant="ghost"
          className="shrink-0 px-3 text-sm"
          aria-expanded={unfolded}
          aria-controls={moreId}
          aria-label={unfolded ? undefined : t.moreLabel(hidden)}
          onClick={() => setUnfolded((current) => !current)}
        >
          {unfolded ? t.less : t.more(hidden)}
        </Button>
      )}
    </div>
  );
}

function NoteItem({ note: { audience, text, highlighted } }: { readonly note: ReaderNote }) {
  const t = useMessages();
  const name = audience === 'everyone' ? t.notes.everyone : t.roster.functions[audience];
  return (
    <li className="wrap-anywhere">
      <strong className={highlighted ? 'text-chord' : undefined}>
        {highlighted ? `${t.notes.yours} · ${name}` : name}:
      </strong>{' '}
      {text}
    </li>
  );
}
