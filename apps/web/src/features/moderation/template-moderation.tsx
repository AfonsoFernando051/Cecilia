'use client';

import type { SharedTemplate, TemplateModeration, TemplateSubmission } from '@missa/api-client';
import {
  formatShortDateTime,
  momentLabel,
  templateChangeLines,
  useMessages,
  useTemplateModeration,
  useTemplateModerationActions,
} from '@missa/app-core';
import type { PublicMomentTemplate } from '@missa/domain';
import { useState, type FormEvent } from 'react';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';

/** Os templates de momentos enviados para todos (BR78), à parte da fila das músicas. */
export function TemplateModerationSection() {
  const t = useMessages();
  const desk = useTemplateModeration();
  const [done, setDone] = useState<string | null>(null);
  return (
    <section className="grid max-w-3xl gap-6" aria-labelledby="templates-title">
      <h2 id="templates-title">{t.moderation.templates.title}</h2>
      {done && <StatusMessage>{done}</StatusMessage>}
      {desk.isPending && <LoadingState label={t.moderation.templates.loading} />}
      {desk.isError && <ErrorState error={desk.error} onRetry={() => void desk.refetch()} />}
      {desk.data && <TemplateLists desk={desk.data} onDone={setDone} />}
    </section>
  );
}

interface RowProps {
  /** O que foi decidido, para anunciar: a linha sai da lista. */
  readonly onDone: (message: string) => void;
}

function TemplateLists({ desk, onDone }: RowProps & { readonly desk: TemplateModeration }) {
  const t = useMessages();
  const texts = t.moderation.templates;
  return (
    <>
      <div className="grid gap-3">
        <h3 id="templates-waiting">{texts.waiting}</h3>
        {desk.submissions.length === 0 ? (
          <p className="text-muted-foreground">{texts.nothingWaiting}</p>
        ) : (
          <ul aria-labelledby="templates-waiting" className="panel divided px-4">
            {desk.submissions.map((submission) => (
              <SubmissionRow key={submission.template.id} submission={submission} onDone={onDone} />
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3">
        <h3 id="templates-published">{texts.published}</h3>
        {desk.published.length === 0 ? (
          <p className="text-muted-foreground">{texts.nonePublished}</p>
        ) : (
          <ul aria-labelledby="templates-published" className="panel divided px-4">
            {desk.published.map((shared) => (
              <SharedRow key={shared.template.id} shared={shared} onDone={onDone} />
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3">
        <h3 id="templates-history">{texts.history}</h3>
        {desk.history.length === 0 ? (
          <p className="text-muted-foreground">{texts.noHistory}</p>
        ) : (
          <ul aria-labelledby="templates-history" className="panel divided px-4">
            {desk.history.map(({ id, action, templateName, note, actorName, at }) => (
              <li key={id} className="grid gap-0.5 py-3">
                <span className="font-semibold wrap-anywhere">
                  {`${t.templateAuditActions[action]} · ${templateName ?? texts.deletedTemplate}`}
                </span>
                <span className="wrap-anywhere">{note}</span>
                <span className="text-sm text-muted-foreground">
                  {actorName} · {formatShortDateTime(at, t)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function TemplateSummary({ template }: { readonly template: PublicMomentTemplate }) {
  const t = useMessages();
  const { type, name, description, moments } = template;
  return (
    <>
      <span className="font-semibold wrap-anywhere">{name}</span>
      <span className="text-sm text-muted-foreground">
        {`${t.eventTypes[type]} · ${t.momentTemplates.momentCount(moments.length)}`}
      </span>
      {description && <span className="text-sm wrap-anywhere">{description}</span>}
      <span className="text-sm wrap-anywhere text-muted-foreground">
        {moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}
      </span>
    </>
  );
}

function SubmissionRow({
  submission,
  onDone,
}: RowProps & { readonly submission: TemplateSubmission }) {
  const t = useMessages();
  const texts = t.moderation.templates;
  const actions = useTemplateModerationActions();
  const { template, authorName, ownSubmission, published } = submission;
  const { id, name } = template;
  const changes = templateChangeLines(submission, t);
  const approve = async () => {
    if (await actions.approve(id)) {
      onDone(`${t.templateAuditActions['template-approved']}: ${name}.`);
    }
  };
  return (
    <li className="grid gap-3 py-4">
      <div className="grid gap-1">
        <TemplateSummary template={template} />
        <span className="text-sm text-muted-foreground">
          {published ? texts.update(authorName) : texts.newTemplate(authorName)}
        </span>
      </div>
      {changes.length > 0 && (
        <div className="grid gap-1 text-sm">
          <span className="font-semibold">{texts.changes}</span>
          <ul className="list-disc ps-5">
            {changes.map((line) => (
              <li key={line} className="wrap-anywhere">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}
      {ownSubmission && <p className="notice">{texts.ownSubmission}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          aria-label={texts.named(texts.approve, name)}
          disabled={actions.pending}
          onClick={() => void approve()}
        >
          {texts.approve}
        </Button>
        <ReasonDialog
          label={texts.reject}
          name={name}
          hint={texts.rejectHint}
          decide={actions.reject}
          actions={actions}
          submissionId={id}
          onDone={() => onDone(`${t.templateAuditActions['template-rejected']}: ${name}.`)}
        />
      </div>
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </li>
  );
}

function SharedRow({ shared, onDone }: RowProps & { readonly shared: SharedTemplate }) {
  const t = useMessages();
  const texts = t.moderation.templates;
  const actions = useTemplateModerationActions();
  const { template, authorName } = shared;
  return (
    <li className="grid gap-3 py-4">
      <div className="grid gap-1">
        <TemplateSummary template={template} />
        <span className="text-sm text-muted-foreground">
          {authorName === null ? texts.noAuthor : texts.sentBy(authorName)}
        </span>
      </div>
      <ReasonDialog
        label={texts.takeDown}
        name={template.name}
        hint={texts.takeDownHint}
        decide={actions.takeDown}
        actions={actions}
        submissionId={template.id}
        onDone={() => onDone(`${t.templateAuditActions['template-taken-down']}: ${template.name}.`)}
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </li>
  );
}

interface ReasonDialogProps {
  readonly label: string;
  readonly name: string;
  readonly hint: string;
  readonly submissionId: string;
  readonly decide: (submissionId: string, reason: string) => Promise<boolean>;
  readonly actions: ReturnType<typeof useTemplateModerationActions>;
  readonly onDone: () => void;
}

/** Recusar e retirar pedem o motivo antes de valer. */
function ReasonDialog(props: ReasonDialogProps) {
  const t = useMessages();
  const { label, name, submissionId, actions } = props;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const done = await props.decide(submissionId, reason);
    if (done) props.onDone();
    // Sem motivo, o erro fica no campo; recusado pelo servidor, na linha do template.
    if (reason.trim()) setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="justify-self-start"
          aria-label={t.moderation.templates.named(label, name)}
          disabled={actions.pending}
        >
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">{label}</DialogTitle>
        <DialogDescription>{t.moderation.templates.named(label, name)}</DialogDescription>
        <form onSubmit={(event) => void submit(event)} noValidate className="grid w-full gap-3">
          <TextField
            label={t.moderation.templates.reason}
            hint={props.hint}
            value={reason}
            maxLength={1000}
            onChange={(event) => setReason(event.currentTarget.value)}
            error={actions.errors.reason}
          />
          <Button
            type="submit"
            variant="destructive"
            className="justify-self-start"
            disabled={actions.pending}
          >
            {label}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
