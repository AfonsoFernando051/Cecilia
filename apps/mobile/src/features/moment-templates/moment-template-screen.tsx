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
  type NamedMomentsEvent,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { SelectField } from '../../ui/select-field';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { TagSwitches } from '../../ui/tag-switches';
import { TextField } from '../../ui/text-field';
import { MomentHeading } from '../setlists/moment-heading';

/** Um template novo, com `templateId` nulo, ou um que já existe (BR73). */
export function MomentTemplateScreen({ templateId }: { templateId: string | null }) {
  const t = useMessages();
  const templates = useMomentTemplates({ enabled: templateId !== null });
  const template = templates.data?.find(({ id }) => id === templateId);
  if (templateId === null) return <TemplateForm template={null} />;
  if (template) return <TemplateForm template={template} />;
  return (
    <Screen title={t.momentTemplates.editTitle}>
      {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
      {templates.isError && (
        <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
      )}
      {templates.isSuccess && (
        <EmptyState
          title={t.momentTemplates.notFoundTitle}
          message={t.momentTemplates.notFoundMessage}
        />
      )}
    </Screen>
  );
}

function TemplateForm({ template }: { template: MomentTemplate | null }) {
  const t = useMessages();
  const router = useRouter();
  const form = useMomentTemplateForm(template);
  const submit = async () => {
    if (await form.submit()) router.back();
  };
  const action = template ? t.momentTemplates.save : t.momentTemplates.create;
  return (
    <Screen title={template ? t.momentTemplates.editTitle : t.momentTemplates.newTemplate}>
      {template ? (
        <Muted>{t.eventTypes[template.type]}</Muted>
      ) : (
        <>
          <SelectField
            label={t.momentTemplates.typeLabel}
            value={form.type}
            options={MOMENT_TEMPLATE_TYPES.map((type) => ({
              value: type,
              label: t.eventTypes[type],
            }))}
            onChange={form.setType}
          />
          <Muted>{t.momentTemplates.typeHint}</Muted>
        </>
      )}
      <TextField
        label={t.momentTemplates.nameLabel}
        placeholder={t.momentTemplates.namePlaceholder}
        maxLength={TEMPLATE_NAME_MAX}
        value={form.name}
        onChangeText={form.setName}
      />
      <TextField
        label={t.momentTemplates.descriptionLabel}
        maxLength={TEMPLATE_DESCRIPTION_MAX}
        value={form.description}
        onChangeText={form.setDescription}
      />
      {form.type === 'mass' ? (
        <MassTemplateMoments form={form} />
      ) : (
        <TemplateMoments form={form} type={form.type} />
      )}
      {form.failure !== null && <ErrorState error={form.failure} />}
      <Button
        label={form.pending ? t.momentTemplates.saving : action}
        disabled={!form.canSave}
        onPress={() => void submit()}
      />
    </Screen>
  );
}

type TemplateFormController = ReturnType<typeof useMomentTemplateForm>;

/** Os momentos do rito, para marcar; a ordem é a dele (BR73). */
function MassTemplateMoments({ form }: { form: TemplateFormController }) {
  const t = useMessages();
  return (
    <>
      <Heading>{t.momentTemplates.moments}</Heading>
      <Muted>{t.momentTemplates.chooseMoments}</Muted>
      <TagSwitches
        options={LITURGICAL_MOMENTS}
        labels={t.moments}
        selected={liturgicalMomentsOf(form.draft.moments)}
        onChange={form.chooseMoments}
      />
    </>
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
  const newMoment = useNewMoment(form);
  const moments = draftMoments(form.draft);
  return (
    <>
      <Heading>{t.momentTemplates.moments}</Heading>
      {moments.length === 0 && <Muted>{t.momentTemplates.noMoments}</Muted>}
      {moments.map(({ momentName }, index) => (
        <MomentHeading
          key={momentName}
          momentName={momentName}
          songs={0}
          isFirst={index === 0}
          isLast={index === moments.length - 1}
          editor={form}
        />
      ))}
      <TextField
        label={t.setlist.newMomentName}
        placeholder={t.setlist.newMomentExample[type]}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={newMoment.name}
        error={newMoment.error}
        editable={!form.isFull}
        {...(form.isFull && { hint: t.momentTemplates.momentLimit })}
        onChangeText={newMoment.change}
      />
      <Button
        label={t.setlist.addMoment}
        variant="outline"
        disabled={!newMoment.typed}
        onPress={newMoment.add}
      />
    </>
  );
}
