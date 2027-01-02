import {
  describeTemplateSharing,
  momentLabel,
  useMessages,
  useMomentTemplateActions,
  useMomentTemplates,
} from '@missa/app-core';
import type { MomentTemplate } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useRouter } from 'expo-router';
import { Copy, Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ConfirmDialog } from '../../ui/confirm-dialog';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';
import { TemplateSharingActions } from './template-sharing-actions';

/** Os templates de momentos da conta (BR73) e como cada um está para os outros (BR78). */
export function MomentTemplatesScreen() {
  const t = useMessages();
  const router = useRouter();
  const templates = useMomentTemplates();
  const actions = useMomentTemplateActions();
  const [removing, setRemoving] = useState<MomentTemplate | null>(null);

  return (
    <Screen title={t.momentTemplates.title}>
      <Muted>{t.momentTemplates.intro}</Muted>
      <Button
        label={t.momentTemplates.newTemplate}
        onPress={() => router.push('/moment-templates/new')}
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
      {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
      {templates.isError && (
        <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
      )}
      {templates.isSuccess && templates.data.length === 0 && (
        <EmptyState title={t.momentTemplates.emptyTitle} message={t.momentTemplates.emptyMessage} />
      )}
      {templates.data?.map((template) => (
        <TemplateCard
          key={template.id}
          template={template}
          actions={actions}
          onEdit={() => router.push(`/moment-templates/${template.id}`)}
          onRemove={() => setRemoving(template)}
        />
      ))}
      {removing && (
        <ConfirmDialog
          title={t.momentTemplates.confirmRemove}
          message={removalMessage(removing, t)}
          confirmLabel={t.momentTemplates.confirmRemove}
          confirmVariant="destructive"
          onConfirm={() => void actions.remove(removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </Screen>
  );
}

/** Excluir também tira da análise e da lista de todos (BR78). */
function removalMessage({ name, sharing }: MomentTemplate, t: Messages): string {
  const view = describeTemplateSharing(sharing, t);
  const question = t.momentTemplates.removeQuestion(name);
  return view?.canStop || view?.canCancel
    ? `${question} ${t.momentTemplates.removeShared}`
    : question;
}

interface TemplateCardProps {
  readonly template: MomentTemplate;
  readonly actions: ReturnType<typeof useMomentTemplateActions>;
  readonly onEdit: () => void;
  readonly onRemove: () => void;
}

function TemplateCard({ template, actions, onEdit, onRemove }: TemplateCardProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const { type, name, description, moments, sharing } = template;
  const { pending } = actions;
  const view = describeTemplateSharing(sharing, t);
  return (
    <Panel>
      <View style={{ gap: spacing[1] }}>
        <Strong>{name}</Strong>
        <Muted>{`${t.eventTypes[type]} · ${t.momentTemplates.momentCount(moments.length)}`}</Muted>
        {description !== '' && <Body>{description}</Body>}
        <Muted>{moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}</Muted>
        {view && <Strong>{view.status}</Strong>}
        {view?.reason && <Body>{view.reason}</Body>}
      </View>
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <Button
          label={t.momentTemplates.edit(name)}
          variant="outline"
          icon={Pencil}
          iconOnly
          onPress={onEdit}
        />
        <Button
          label={t.momentTemplates.copy(name)}
          variant="outline"
          icon={Copy}
          iconOnly
          disabled={pending}
          onPress={() => void actions.copy(template)}
        />
        <Button
          label={t.momentTemplates.remove(name)}
          variant="outline"
          icon={Trash2}
          iconOnly
          disabled={pending}
          onPress={onRemove}
        />
      </View>
      {view && <TemplateSharingActions template={template} view={view} actions={actions} />}
    </Panel>
  );
}
