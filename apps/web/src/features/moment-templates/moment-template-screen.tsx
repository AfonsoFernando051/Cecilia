'use client';

import {
  useMessages,
  useMomentTemplateForm,
  useMomentTemplates,
  useNewMoment,
} from '@missa/app-core';
import {
  draftMoments,
  LITURGICAL_MOMENTS,
  liturgicalMomentsOf,
  MOMENT_NAME_MAX_LENGTH,
  MOMENT_TEMPLATE_TYPES,
  TEMPLATE_DESCRIPTION_MAX,
  TEMPLATE_NAME_MAX,
  type MomentTemplate,
  type MomentTemplateType,
  type NamedMomentsEvent,
} from '@missa/domain';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, type FormEvent } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { TagCheckboxes } from '../../components/tag-checkboxes';
import { SelectField, TextAreaField, TextField } from '../../components/ui/field';
import { MomentHeading } from '../setlists/moment-heading';

/** Um template novo, com `templateId` nulo, ou um que já existe (BR73). */
export function MomentTemplateScreen({ templateId }: { templateId: string | null }) {
  const t = useMessages();
  const templates = useMomentTemplates({ enabled: templateId !== null });
  if (templateId === null) return <TemplateForm template={null} />;
  if (templates.isPending) return <LoadingState label={t.momentTemplates.loading} />;
  if (templates.isError) {
    return <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />;
  }
  const template = templates.data.find(({ id }) => id === templateId);
  if (template) return <TemplateForm template={template} />;
  return (
    <EmptyState
      title={t.momentTemplates.notFoundTitle}
      message={t.momentTemplates.notFoundMessage}
      action={<ButtonLink href="/moment-templates">{t.momentTemplates.backToList}</ButtonLink>}
    />
  );
}

function TemplateForm({ template }: { template: MomentTemplate | null }) {
  const t = useMessages();
  const router = useRouter();
  const form = useMomentTemplateForm(template);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await form.submit()) router.push('/moment-templates');
  };
  return (
    <>
      <PageHeader
        title={template ? t.momentTemplates.editTitle : t.momentTemplates.newTemplate}
        description={template && <p>{t.eventTypes[template.type]}</p>}
      />
      <form onSubmit={(event) => void submit(event)} noValidate className="grid max-w-3xl gap-5">
        {!template && (
          <SelectField
            label={t.momentTemplates.typeLabel}
            hint={t.momentTemplates.typeHint}
            value={form.type}
            onChange={(event) => form.setType(event.currentTarget.value as MomentTemplateType)}
          >
            {MOMENT_TEMPLATE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.eventTypes[type]}
              </option>
            ))}
          </SelectField>
        )}
        <TextField
          label={t.momentTemplates.nameLabel}
          placeholder={t.momentTemplates.namePlaceholder}
          maxLength={TEMPLATE_NAME_MAX}
          value={form.name}
          onChange={(event) => form.setName(event.currentTarget.value)}
        />
        <TextAreaField
          label={t.momentTemplates.descriptionLabel}
          maxLength={TEMPLATE_DESCRIPTION_MAX}
          rows={2}
          value={form.description}
          onChange={(event) => form.setDescription(event.currentTarget.value)}
        />
        {form.type === 'mass' ? (
          <MassTemplateMoments form={form} />
        ) : (
          <TemplateMoments form={form} type={form.type} />
        )}
        {form.failure !== null && <ErrorState error={form.failure} />}
        <Button type="submit" disabled={!form.canSave} className="justify-self-start">
          {form.pending
            ? t.momentTemplates.saving
            : template
              ? t.momentTemplates.save
              : t.momentTemplates.create}
        </Button>
      </form>
    </>
  );
}

type TemplateFormController = ReturnType<typeof useMomentTemplateForm>;

/** Os momentos do rito, para marcar; a ordem é a dele (BR73). */
function MassTemplateMoments({ form }: { form: TemplateFormController }) {
  const t = useMessages();
  return (
    <TagCheckboxes
      legend={t.momentTemplates.moments}
      hint={t.momentTemplates.chooseMoments}
      options={LITURGICAL_MOMENTS}
      labels={t.moments}
      selected={liturgicalMomentsOf(form.draft.moments)}
      onChange={form.chooseMoments}
    />
  );
}

function TemplateMoments({
  form,
  type,
}: {
  form: TemplateFormController;
  type: NamedMomentsEvent;
}) {
  const t = useMessages();
  const id = useId();
  const newMoment = useNewMoment(form);
  const moments = draftMoments(form.draft);
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id}>{t.momentTemplates.moments}</h2>
      {moments.length === 0 && (
        <p className="text-muted-foreground">{t.momentTemplates.noMoments}</p>
      )}
      {moments.length > 0 && (
        <ol aria-labelledby={id} className="panel divided px-4">
          {moments.map(({ momentName }, index) => (
            <li key={momentName} className="grid gap-2 py-3">
              <MomentHeading
                momentName={momentName}
                titleId={`${id}-${index}`}
                songs={0}
                isFirst={index === 0}
                isLast={index === moments.length - 1}
                editor={form}
              />
            </li>
          ))}
        </ol>
      )}
      <TextField
        label={t.setlist.newMomentName}
        placeholder={t.setlist.newMomentExample[type]}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={newMoment.name}
        error={newMoment.error}
        disabled={form.isFull}
        {...(form.isFull && { hint: t.momentTemplates.momentLimit })}
        onChange={(event) => newMoment.change(event.currentTarget.value)}
        onKeyDown={(event) => {
          // Enter acrescenta o momento, em vez de gravar um template pela metade.
          if (event.key !== 'Enter') return;
          event.preventDefault();
          newMoment.add();
        }}
      />
      <Button
        variant="outline"
        disabled={!newMoment.typed}
        onClick={newMoment.add}
        className="justify-self-start"
      >
        <Plus aria-hidden size={18} />
        {t.setlist.addMoment}
      </Button>
    </section>
  );
}
