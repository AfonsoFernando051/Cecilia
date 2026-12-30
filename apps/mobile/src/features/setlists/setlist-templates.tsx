import {
  useMessages,
  useMomentTemplateActions,
  useMomentTemplates,
  type SetlistEditorController,
} from '@missa/app-core';
import { draftMoments, TEMPLATE_NAME_MAX, type MomentTemplateType } from '@missa/domain';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';

interface SetlistTemplatesProps {
  readonly editor: SetlistEditorController;
  readonly type: MomentTemplateType;
}

/** Sem momentos, começa de um template; com eles, guarda-os como um (BR73, BR74). */
export function SetlistTemplates({ editor, type }: SetlistTemplatesProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const moments = draftMoments(editor.draft).flatMap(({ momentName }) => momentName ?? []);
  const close = () => setOpen(false);
  if (moments.length === 0) {
    return (
      <>
        <Button
          label={t.momentTemplates.start}
          variant="outline"
          disabled={editor.pending}
          onPress={() => setOpen(true)}
        />
        {open && <StartSheet editor={editor} type={type} onClose={close} />}
      </>
    );
  }
  return (
    <>
      <Button
        label={t.momentTemplates.saveFromSetlist}
        variant="outline"
        onPress={() => {
          setSaved(false);
          setOpen(true);
        }}
      />
      {saved && (
        <Muted accessibilityLiveRegion="polite">{t.momentTemplates.savedFromSetlist}</Muted>
      )}
      {open && (
        <SaveSheet
          moments={moments}
          type={type}
          onClose={close}
          onSaved={() => {
            setSaved(true);
            close();
          }}
        />
      )}
    </>
  );
}

function StartSheet({ editor, type, onClose }: SetlistTemplatesProps & { onClose: () => void }) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const templates = useMomentTemplates();
  const options = templates.data?.filter((template) => template.type === type) ?? [];
  return (
    <BottomSheet title={t.momentTemplates.start} onClose={onClose}>
      <View style={{ gap: spacing[3] }}>
        <Muted>{t.momentTemplates.startHint}</Muted>
        {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
        {templates.isError && (
          <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
        )}
        {templates.isSuccess && options.length === 0 && (
          <>
            <Body>{t.momentTemplates.noneForType(t.eventTypes[type].toLowerCase())}</Body>
            <Button
              label={t.momentTemplates.newTemplate}
              variant="outline"
              onPress={() => {
                onClose();
                router.push('/moment-templates/new');
              }}
            />
          </>
        )}
        {options.map(({ id, name, description, moments }) => (
          <View key={id} style={{ gap: spacing[1] }}>
            <Strong>{name}</Strong>
            {description !== '' && <Body>{description}</Body>}
            <Muted>{moments.join(' · ')}</Muted>
            <Button
              label={t.momentTemplates.use}
              accessibilityLabel={t.momentTemplates.useNamed(name)}
              variant="outline"
              onPress={() => {
                editor.applyTemplate(moments);
                onClose();
              }}
            />
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

interface SaveSheetProps {
  readonly moments: readonly string[];
  readonly type: MomentTemplateType;
  readonly onClose: () => void;
  readonly onSaved: () => void;
}

function SaveSheet({ moments, type, onClose, onSaved }: SaveSheetProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const { create, failure, pending } = useMomentTemplateActions();
  const [name, setName] = useState('');
  const save = async () => {
    if (await create({ type, name, description: '', moments })) onSaved();
  };
  return (
    <BottomSheet
      title={t.momentTemplates.saveFromSetlist}
      onClose={onClose}
      closeDisabled={pending}
    >
      <View style={{ gap: spacing[3] }}>
        <Muted>{t.momentTemplates.saveFromSetlistHint}</Muted>
        <TextField
          label={t.momentTemplates.nameLabel}
          placeholder={t.momentTemplates.namePlaceholder}
          maxLength={TEMPLATE_NAME_MAX}
          value={name}
          onChangeText={setName}
        />
        {failure !== null && <ErrorState error={failure} />}
        <Button
          label={pending ? t.momentTemplates.saving : t.momentTemplates.create}
          disabled={pending || name.trim() === ''}
          onPress={() => void save()}
        />
      </View>
    </BottomSheet>
  );
}
