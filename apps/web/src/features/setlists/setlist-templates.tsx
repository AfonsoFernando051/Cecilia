'use client';

import {
  useMessages,
  useMomentTemplateActions,
  useMomentTemplates,
  type SetlistEditorController,
} from '@missa/app-core';
import { draftMoments, TEMPLATE_NAME_MAX, type MomentTemplateType } from '@missa/domain';
import { useState, type FormEvent } from 'react';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';

interface SetlistTemplatesProps {
  readonly editor: SetlistEditorController;
  readonly type: MomentTemplateType;
}

/** Sem momentos, começa de um template; com eles, guarda-os como um (BR73, BR74). */
export function SetlistTemplates({ editor, type }: SetlistTemplatesProps) {
  const t = useMessages();
  const [saved, setSaved] = useState(false);
  const moments = draftMoments(editor.draft).flatMap(({ momentName }) => momentName ?? []);
  if (moments.length === 0) return <StartFromTemplate editor={editor} type={type} />;
  return (
    <div className="grid justify-items-start gap-2">
      <SaveAsTemplate moments={moments} type={type} onSaved={setSaved} />
      {saved && <StatusMessage>{t.momentTemplates.savedFromSetlist}</StatusMessage>}
    </div>
  );
}

function StartFromTemplate({ editor, type }: SetlistTemplatesProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const templates = useMomentTemplates({ enabled: open });
  const options = templates.data?.filter((template) => template.type === type) ?? [];
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="justify-self-start" disabled={editor.pending}>
          {t.momentTemplates.start}
        </Button>
      </DialogTrigger>
      <DialogContent className="dialog-content dialog-scroll">
        <DialogTitle className="text-xl">{t.momentTemplates.start}</DialogTitle>
        <DialogDescription>{t.momentTemplates.startHint}</DialogDescription>
        {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
        {templates.isError && (
          <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
        )}
        {templates.isSuccess && options.length === 0 && (
          <div className="grid justify-items-start gap-3">
            <p>{t.momentTemplates.noneForType(t.eventTypes[type].toLowerCase())}</p>
            <ButtonLink variant="outline" href="/moment-templates/new">
              {t.momentTemplates.newTemplate}
            </ButtonLink>
          </div>
        )}
        {options.length > 0 && (
          <ul aria-label={t.momentTemplates.listLabel} className="divided">
            {options.map(({ id, name, description, moments }) => (
              <li key={id} className="grid justify-items-start gap-1.5 py-3">
                <span className="font-semibold wrap-anywhere">{name}</span>
                {description && <span className="text-sm wrap-anywhere">{description}</span>}
                <span className="text-sm wrap-anywhere text-muted-foreground">
                  {moments.join(' · ')}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={t.momentTemplates.useNamed(name)}
                  onClick={() => {
                    editor.applyTemplate(moments);
                    setOpen(false);
                  }}
                >
                  {t.momentTemplates.use}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface SaveAsTemplateProps {
  readonly moments: readonly string[];
  readonly type: MomentTemplateType;
  readonly onSaved: (saved: boolean) => void;
}

function SaveAsTemplate({ moments, type, onSaved }: SaveAsTemplateProps) {
  const t = useMessages();
  const { create, failure, pending } = useMomentTemplateActions();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!(await create({ type, name, description: '', moments }))) return;
    setName('');
    setOpen(false);
    onSaved(true);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onSaved(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          {t.momentTemplates.saveFromSetlist}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.momentTemplates.saveFromSetlist}</DialogTitle>
        <DialogDescription>{t.momentTemplates.saveFromSetlistHint}</DialogDescription>
        <form onSubmit={(event) => void submit(event)} noValidate className="grid w-full gap-3">
          <TextField
            label={t.momentTemplates.nameLabel}
            placeholder={t.momentTemplates.namePlaceholder}
            maxLength={TEMPLATE_NAME_MAX}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
          />
          {failure !== null && <ErrorState error={failure} />}
          <Button
            type="submit"
            disabled={pending || name.trim() === ''}
            className="justify-self-start"
          >
            {pending ? t.momentTemplates.saving : t.momentTemplates.create}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
