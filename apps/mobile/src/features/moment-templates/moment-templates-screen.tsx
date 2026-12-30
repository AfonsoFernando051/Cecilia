import {
  momentLabel,
  useMessages,
  useMomentTemplateActions,
  useMomentTemplates,
} from '@missa/app-core';
import type { MomentTemplate } from '@missa/domain';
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

/** Os templates de momentos da conta (BR73). */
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
          pending={actions.pending}
          onEdit={() => router.push(`/moment-templates/${template.id}`)}
          onCopy={() => void actions.copy(template)}
          onRemove={() => setRemoving(template)}
        />
      ))}
      {removing && (
        <ConfirmDialog
          title={t.momentTemplates.confirmRemove}
          message={t.momentTemplates.removeQuestion(removing.name)}
          confirmLabel={t.momentTemplates.confirmRemove}
          confirmVariant="destructive"
          onConfirm={() => void actions.remove(removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </Screen>
  );
}

interface TemplateCardProps {
  readonly template: MomentTemplate;
  readonly pending: boolean;
  readonly onEdit: () => void;
  readonly onCopy: () => void;
  readonly onRemove: () => void;
}

function TemplateCard({ template, pending, onEdit, onCopy, onRemove }: TemplateCardProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const { type, name, description, moments } = template;
  return (
    <Panel>
      <View style={{ gap: spacing[1] }}>
        <Strong>{name}</Strong>
        <Muted>{`${t.eventTypes[type]} · ${t.momentTemplates.momentCount(moments.length)}`}</Muted>
        {description !== '' && <Body>{description}</Body>}
        <Muted>{moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}</Muted>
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
          onPress={onCopy}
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
    </Panel>
  );
}
