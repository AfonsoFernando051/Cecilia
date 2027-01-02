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
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';

interface SetlistTemplatesProps {
  readonly editor: SetlistEditorController;
  readonly eventType: EventType;
}

/** Sem momentos, começa de um template; com eles, guarda-os como um (BR73, BR74). */
export function SetlistTemplates({ editor, eventType }: SetlistTemplatesProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const moments = draftMoments(editor.draft).flatMap(({ momentName }) => momentName ?? []);
  const type = momentsTypeOf(eventType, editor.draft);
  const close = () => setOpen(false);
  if (templateTypesOf(eventType).length === 0) return null;
  if (moments.length === 0 || !type) {
    return (
      <>
        <Button
          label={t.momentTemplates.start}
          variant="outline"
          disabled={editor.pending}
          onPress={() => setOpen(true)}
        />
        {open && <StartSheet editor={editor} eventType={eventType} onClose={close} />}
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
      {eventType === 'rehearsal' && (
        <ConfirmButton
          label={t.setlist.clearMoments}
          variant="ghost"
          title={t.setlist.clearMoments}
          message={t.setlist.clearMomentsQuestion}
          confirmLabel={t.setlist.clearMoments}
          onConfirm={() => editor.dispatch({ type: 'clear-moments' })}
        />
      )}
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

function StartSheet({
  editor,
  eventType,
  onClose,
}: SetlistTemplatesProps & { onClose: () => void }) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const picker = useTemplatePicker(eventType);
  const { query: templates, options, source } = picker;
  const row = { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] } as const;
  return (
    <BottomSheet title={t.momentTemplates.start} onClose={onClose}>
      <View style={{ gap: spacing[3] }}>
        <Muted>{t.momentTemplates.startHint}</Muted>
        <View accessibilityLabel={t.momentTemplates.source} style={row}>
          {(['own', 'public'] as const).map((value) => (
            <Button
              key={value}
              label={t.momentTemplates.sources[value]}
              variant="outline"
              selected={source === value}
              onPress={() => picker.setSource(value)}
            />
          ))}
        </View>
        {picker.typeFilters.length > 0 && (
          <>
            <Muted>{t.momentTemplates.typeFilter}</Muted>
            <View style={row}>
              {picker.typeFilters.map((value) => (
                <Button
                  key={value}
                  label={t.eventTypes[value]}
                  variant="outline"
                  selected={picker.type === value}
                  onPress={() => picker.setType(picker.type === value ? '' : value)}
                />
              ))}
            </View>
          </>
        )}
        {templates.isPending && <LoadingState label={t.momentTemplates.loading} />}
        {templates.isError && (
          <ErrorState error={templates.error} onRetry={() => void templates.refetch()} />
        )}
        {templates.isSuccess && options.length === 0 && (
          <>
            <Body>{picker.emptyMessage}</Body>
            {source === 'own' && (
              <Button
                label={t.momentTemplates.newTemplate}
                variant="outline"
                onPress={() => {
                  onClose();
                  router.push('/moment-templates/new');
                }}
              />
            )}
          </>
        )}
        {options.map(({ id, type, name, description, moments }) => (
          <View key={id} style={{ gap: spacing[1] }}>
            <Strong>{name}</Strong>
            <Muted>
              {[
                ...(eventType === 'rehearsal' ? [t.eventTypes[type]] : []),
                t.momentTemplates.momentCount(moments.length),
              ].join(' · ')}
            </Muted>
            {description !== '' && <Body>{description}</Body>}
            <Muted>{moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}</Muted>
            <Button
              label={t.momentTemplates.use}
              accessibilityLabel={t.momentTemplates.useNamed(name)}
              variant="outline"
              onPress={() => {
                editor.applyTemplate({ type, moments }, eventType);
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
