'use client';

import { useMessages, useTeamNoteForm } from '@missa/app-core';
import { NOTE_AUDIENCES, type NoteAudience, type TeamNote } from '@missa/domain';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../components/ui/dialog';
import { SelectField, TextField } from '../../components/ui/field';

interface TeamNotesDialogProps {
  readonly title: string;
  readonly notes: readonly TeamNote[];
  readonly onChange: (audience: NoteAudience, text: string) => void;
  readonly onClose: () => void;
}

/** As anotações da equipe numa música do rascunho (BR71). */
export function TeamNotesDialog({ title, notes, onChange, onClose }: TeamNotesDialogProps) {
  const t = useMessages();
  const form = useTeamNoteForm({ notes, onChange });
  const nameOf = (audience: NoteAudience) =>
    audience === 'everyone' ? t.notes.everyone : t.roster.functions[audience];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle className="text-xl">{t.notes.teamOf(title)}</DialogTitle>
        <DialogDescription>{t.notes.teamHint}</DialogDescription>
        {notes.length > 0 && (
          <ul aria-label={t.notes.team} className="divided">
            {notes.map(({ audience, text }) => (
              <li key={audience} className="flex items-center gap-2 py-2">
                <p className="min-w-0 flex-1 text-sm wrap-anywhere">
                  <strong>{nameOf(audience)}:</strong> {text}
                </p>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.notes.edit(nameOf(audience))}
                  onClick={() => form.chooseAudience(audience)}
                >
                  <Pencil aria-hidden size={18} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t.notes.remove(nameOf(audience))}
                  onClick={() => form.remove(audience)}
                >
                  <Trash2 aria-hidden size={18} />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (form.canSave) form.save();
          }}
        >
          <SelectField
            label={t.notes.audience}
            value={form.audience}
            onChange={(event) => {
              const chosen = NOTE_AUDIENCES.find((name) => name === event.currentTarget.value);
              if (chosen) form.chooseAudience(chosen);
            }}
          >
            {NOTE_AUDIENCES.map((audience) => (
              <option key={audience} value={audience}>
                {nameOf(audience)}
              </option>
            ))}
          </SelectField>
          <TextField
            label={t.notes.text}
            hint={t.notes.textHint(form.maxLength)}
            maxLength={form.maxLength}
            value={form.text}
            onChange={(event) => form.write(event.currentTarget.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={!form.canSave}>
              {t.notes.save}
            </Button>
            <Button variant="outline" onClick={onClose}>
              {t.common.close}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
