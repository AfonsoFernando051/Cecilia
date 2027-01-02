'use client';

import {
  describeTemplateSharing,
  momentLabel,
  useMessages,
  useMomentTemplateActions,
  useMomentTemplates,
} from '@missa/app-core';
import type { MomentTemplate } from '@missa/domain';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';
import { TemplateSharingActions } from './template-sharing-actions';

/** Os templates de momentos da conta (BR73) e como cada um está para os outros (BR78). */
export function MomentTemplatesScreen() {
  const t = useMessages();
  const templates = useMomentTemplates();
  const actions = useMomentTemplateActions();

  return (
    <>
      <PageHeader
        title={t.momentTemplates.title}
        description={<p>{t.momentTemplates.intro}</p>}
        actions={
          <ButtonLink href="/moment-templates/new">
            <Plus aria-hidden size={18} strokeWidth={1.75} />
            {t.momentTemplates.newTemplate}
          </ButtonLink>
        }
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
      {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
      {templates.isError && (
        <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
      )}
      {templates.isSuccess && templates.data.length === 0 && (
        <EmptyState title={t.momentTemplates.emptyTitle} message={t.momentTemplates.emptyMessage} />
      )}
      {templates.isSuccess && templates.data.length > 0 && (
        <ul aria-label={t.momentTemplates.listLabel} className="panel divided max-w-3xl px-4">
          {templates.data.map((template) => (
            <TemplateRow key={template.id} template={template} actions={actions} />
          ))}
        </ul>
      )}
    </>
  );
}

interface TemplateRowProps {
  readonly template: MomentTemplate;
  readonly actions: ReturnType<typeof useMomentTemplateActions>;
}

function TemplateRow({ template, actions }: TemplateRowProps) {
  const t = useMessages();
  const { id, type, name, description, moments, sharing } = template;
  const { pending } = actions;
  const view = describeTemplateSharing(sharing, t);
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-4">
      <div className="grid min-w-0 flex-1 basis-60 gap-1">
        <span className="font-semibold wrap-anywhere">{name}</span>
        <span className="text-sm text-muted-foreground">
          {`${t.eventTypes[type]} · ${t.momentTemplates.momentCount(moments.length)}`}
        </span>
        {description && <span className="text-sm wrap-anywhere">{description}</span>}
        <span className="text-sm wrap-anywhere text-muted-foreground">
          {moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}
        </span>
        {view && <span className="text-sm font-semibold">{view.status}</span>}
        {view?.reason && <span className="text-sm wrap-anywhere">{view.reason}</span>}
      </div>
      <div className="flex gap-1">
        <ButtonLink
          variant="ghost"
          size="icon"
          href={`/moment-templates/${id}`}
          aria-label={t.momentTemplates.edit(name)}
        >
          <Pencil aria-hidden size={18} />
        </ButtonLink>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t.momentTemplates.copy(name)}
          disabled={pending}
          onClick={() => void actions.copy(template)}
        >
          <Copy aria-hidden size={18} />
        </Button>
        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.momentTemplates.remove(name)}
              disabled={pending}
            >
              <Trash2 aria-hidden size={18} />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle className="text-xl">{t.momentTemplates.confirmRemove}</DialogTitle>
            <DialogDescription>
              {t.momentTemplates.removeQuestion(name)}
              {(view?.canStop || view?.canCancel) && ` ${t.momentTemplates.removeShared}`}
            </DialogDescription>
            <div className="flex flex-wrap gap-2">
              <DialogClose asChild>
                <Button variant="destructive" onClick={() => void actions.remove(id)}>
                  {t.momentTemplates.confirmRemove}
                </Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="outline">{t.common.cancel}</Button>
              </DialogClose>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      {view && (
        <div className="basis-full">
          <TemplateSharingActions template={template} view={view} actions={actions} />
        </div>
      )}
    </li>
  );
}
