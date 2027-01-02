import { useMessages, useSetlistReuseOptions, type SetlistEditorController } from '@missa/app-core';
import type { EventType } from '@missa/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';

interface Props {
  readonly ministryId: string;
  readonly setlistId: string;
  readonly eventType: EventType;
  readonly editor: SetlistEditorController;
}

export function SetlistReuse({ ministryId, setlistId, eventType, editor }: Props) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const { online, options, query } = useSetlistReuseOptions(
    open ? ministryId : undefined,
    setlistId,
    eventType,
  );
  return (
    <>
      <Button
        label={t.setlist.reuse}
        variant="outline"
        disabled={editor.pending}
        onPress={() => setOpen(true)}
      />
      {open && (
        <BottomSheet
          title={t.setlist.reuse}
          onClose={() => setOpen(false)}
          closeDisabled={editor.pending}
        >
          <View style={{ gap: spacing[2] }}>
            <Muted>{t.setlist.reuseHint}</Muted>
            {!online && <Muted>{t.errors.offline.message}</Muted>}
            {online && query.isPending && <LoadingState label={t.setlist.reuseLoading} />}
            {online && query.isError && (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            )}
            {online && query.isSuccess && options.length === 0 && (
              <Muted>{t.setlist.reuseNoEvents}</Muted>
            )}
            {editor.failure !== null && <ErrorState error={editor.failure} />}
            {editor.pending && <LoadingState label={t.setlist.reuseCopying} />}
            {online &&
              query.isSuccess &&
              options.map(({ id, label }) => (
                <Button
                  key={id}
                  label={label}
                  variant="outline"
                  disabled={editor.pending}
                  onPress={() => void editor.reuseFrom(id, eventType)}
                />
              ))}
          </View>
        </BottomSheet>
      )}
    </>
  );
}
