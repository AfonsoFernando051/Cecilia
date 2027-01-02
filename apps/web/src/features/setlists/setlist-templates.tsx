'use client';

import {
  momentLabel,
  useMessages,
  useMomentTemplateActions,
  useTemplatePicker,
  type SetlistEditorController,
} from '@missa/app-core';
import {
  draftMoments,
  momentsTypeOf,
  TEMPLATE_NAME_MAX,
  templateTypesOf,
  type EventType,
  type MomentTemplateType,
} from '@missa/domain';
import { useState, type FormEvent } from 'react';
import { FilterGroup } from '../../components/filter-group';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';

interface SetlistTemplatesProps {
  readonly editor: SetlistEditorController;
  readonly eventType: EventType;
}

/** Sem momentos, começa de um template; com eles, guarda-os como um (BR73, BR74). */
export function SetlistTemplates({ editor, eventType }: SetlistTemplatesProps) {
  const t = useMessages();
  const [saved, setSaved] = useState(false);
  if (templateTypesOf(eventType).length === 0) return null;
  const moments = draftMoments(editor.draft).flatMap(({ momentName }) => momentName ?? []);
  const type = momentsTypeOf(eventType, editor.draft);
  if (moments.length === 0 || !type) {
    return <StartFromTemplate editor={editor} eventType={eventType} />;
  }
  return (
    <div className="grid justify-items-start gap-2">
      <div className="flex flex-wrap gap-2">
        <SaveAsTemplate moments={moments} type={type} onSaved={setSaved} />
        {eventType === 'rehearsal' && (
          <ClearMoments onConfirm={() => editor.dispatch({ type: 'clear-moments' })} />
        )}
      </div>
      {saved && <StatusMessage>{t.momentTemplates.savedFromSetlist}</StatusMessage>}
    </div>
  );
}

function StartFromTemplate({ editor, eventType }: SetlistTemplatesProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const picker = useTemplatePicker(eventType, { enabled: open });
  const { query: templates, options, source } = picker;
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
        <FilterGroup
          label={t.momentTemplates.source}
          options={[
            { value: 'own', label: t.momentTemplates.sources.own },
            { value: 'public', label: t.momentTemplates.sources.public },
          ]}
          selected={source}
          // Uma das duas listas está sempre à mostra: tocar na atual não a desmarca.
          onSelect={(next) => next && picker.setSource(next)}
        />
        {picker.typeFilters.length > 0 && (
          <FilterGroup
            label={t.momentTemplates.typeFilter}
            options={picker.typeFilters.map((value) => ({ value, label: t.eventTypes[value] }))}
            selected={picker.type}
            onSelect={picker.setType}
          />
        )}
        {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
        {templates.isError && (
          <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
        )}
        {templates.isSuccess && options.length === 0 && (
          <div className="grid justify-items-start gap-3">
            <p>{picker.emptyMessage}</p>
            {source === 'own' && (
              <ButtonLink variant="outline" href="/moment-templates/new">
                {t.momentTemplates.newTemplate}
              </ButtonLink>
            )}
          </div>
        )}
        {options.length > 0 && (
          <ul aria-label={picker.listLabel} className="divided">
            {options.map(({ id, type, name, description, moments }) => (
              <li key={id} className="grid justify-items-start gap-1.5 py-3">
                <span className="font-semibold wrap-anywhere">{name}</span>
                <span className="text-sm text-muted-foreground">
                  {[
                    ...(eventType === 'rehearsal' ? [t.eventTypes[type]] : []),
                    t.momentTemplates.momentCount(moments.length),
                  ].join(' · ')}
                </span>
                {description && <span className="text-sm wrap-anywhere">{description}</span>}
                <span className="text-sm wrap-anywhere text-muted-foreground">
                  {moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={t.momentTemplates.useNamed(name)}
                  onClick={() => {
                    editor.applyTemplate({ type, moments }, eventType);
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

/** Volta à lista livre, com as músicas na ordem (BR76). */
function ClearMoments({ onConfirm }: { onConfirm: () => void }) {
  const t = useMessages();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          {t.setlist.clearMoments}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{t.setlist.clearMoments}</DialogTitle>
        <DialogDescription>{t.setlist.clearMomentsQuestion}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <DialogClose asChild>
            <Button onClick={onConfirm}>{t.setlist.clearMoments}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="outline">{t.common.cancel}</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
