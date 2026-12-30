'use client';

import { useMessages, usePersonalNote } from '@missa/app-core';
import { NotebookPen } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { TextAreaField } from '../../components/ui/field';

interface PersonalNoteProps {
  readonly songId: string | undefined;
  /** O texto que veio na cópia do aparelho, para ler sem rede. */
  readonly kept?: string | undefined;
  /** No modo foco só se lê. */
  readonly readOnly: boolean;
}

/** O lembrete que só a própria pessoa lê nesta música (BR71). */
export function PersonalNote({ songId, kept, readOnly }: PersonalNoteProps) {
  const t = useMessages();
  const note = usePersonalNote(songId, kept);
  if (note.draft !== null && !readOnly) {
    return (
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          note.save();
        }}
      >
        <TextAreaField
          autoFocus
          label={t.notes.personal}
          hint={t.notes.personalHint}
          error={note.failure}
          rows={3}
          maxLength={note.maxLength}
          value={note.draft}
          onChange={(event) => note.write(event.currentTarget.value)}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={note.saving}>
            {note.saving ? t.common.saving : t.notes.savePersonal}
          </Button>
          <Button variant="outline" size="sm" disabled={note.saving} onClick={note.cancel}>
            {t.common.cancel}
          </Button>
        </div>
      </form>
    );
  }
  const editable = note.canWrite && !readOnly;
  if (!note.text && !editable) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {note.text && (
        <p className="min-w-0 whitespace-pre-line wrap-anywhere">
          <strong>{t.notes.personal}:</strong> {note.text}
        </p>
      )}
      {editable && (
        <Button variant="outline" size="sm" onClick={note.edit}>
          <NotebookPen aria-hidden size={16} />{' '}
          {note.text ? t.notes.editPersonal : t.notes.writePersonal}
        </Button>
      )}
    </div>
  );
}
