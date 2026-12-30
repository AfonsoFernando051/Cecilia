'use client';

import { useMessages, usePersonalNote } from '@missa/app-core';
import { PencilLine } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { TextAreaField } from '../../components/ui/field';
import { useStagePanel } from './use-stage-panel';

/**
 * O lembrete que só a própria pessoa lê nesta música (BR72), escrito num painel sob o
 * cabeçalho: no alto, o teclado do celular não o cobre. Sem rede não há como guardar, e o
 * botão não aparece.
 */
export function PersonalNoteEditor({ songId }: { readonly songId: string | undefined }) {
  const t = useMessages();
  const note = usePersonalNote(songId);
  const { draft } = note;
  const panel = useStagePanel({
    open: draft !== null,
    onOpenChange: (open) => (open ? note.edit() : note.cancel()),
    closeOutside: false,
  });

  if (!note.canWrite) return null;
  return (
    <div ref={panel.root} className="relative" onKeyDown={panel.onKeyDown}>
      <Button
        {...panel.trigger}
        variant="ghost"
        size="icon"
        aria-label={note.text ? t.notes.editPersonal : t.notes.writePersonal}
      >
        <PencilLine aria-hidden strokeWidth={1.75} />
      </Button>
      {draft !== null && (
        <form
          id={panel.panelId}
          className="stage-drop grid gap-3"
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
            value={draft}
            onChange={(event) => note.write(event.currentTarget.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={note.saving}>
              {note.saving ? t.common.saving : t.notes.savePersonal}
            </Button>
            <Button variant="outline" disabled={note.saving} onClick={note.cancel}>
              {t.common.cancel}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
