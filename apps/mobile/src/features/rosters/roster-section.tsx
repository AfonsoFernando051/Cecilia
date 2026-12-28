import { useMessages, useRoster, type RosterController } from '@missa/app-core';
import type { MinistryEvent, RosterAnswer, RosterEntry } from '@missa/domain';
import { rosterFunctionNames } from '@missa/i18n';
import { Pencil, UserMinus, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ActionSheetButton } from '../../ui/action-sheet';
import { Badge, type BadgeTone } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { AlertMessage, ErrorState } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { OwnAnswer } from './own-answer';
import { RosterForm } from './roster-form';

const TONE: Readonly<Record<RosterAnswer, BadgeTone>> = {
  going: 'success',
  not_going: 'danger',
  pending: 'neutral',
};

/** Quem toca e canta nesta data, e quem vai (BR59). Vazia, só aparece para quem pode montá-la. */
export function RosterSection({ event }: { readonly event: MinistryEvent }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const roster = useRoster(event);
  const [editing, setEditing] = useState<RosterEntry | 'new' | null>(null);
  const { entries, own, canChange } = roster;
  if (roster.loadError) return <ErrorState error={roster.loadError} onRetry={roster.retry} />;
  if (!entries || (entries.length === 0 && !canChange)) return null;

  const openForm = (target: RosterEntry | 'new') => {
    roster.clearFailure();
    setEditing(target);
  };
  return (
    <View testID="roster" style={{ gap: spacing[3] }}>
      <View style={{ gap: spacing[1] }}>
        <Heading>{t.roster.title}</Heading>
        {roster.summary !== '' && <Muted>{roster.summary}</Muted>}
      </View>
      {own && roster.canAnswer && <OwnAnswer roster={roster} own={own} />}
      {roster.failure && !editing && <AlertMessage>{roster.failure}</AlertMessage>}
      {entries.length === 0 ? (
        <Muted>{t.roster.empty}</Muted>
      ) : (
        <Panel>
          {entries.map((entry) => (
            <RosterRow
              key={entry.userId}
              entry={entry}
              roster={roster}
              onEdit={() => openForm(entry)}
            />
          ))}
        </Panel>
      )}
      {editing ? (
        <RosterForm
          key={editing === 'new' ? 'new' : editing.userId}
          roster={roster}
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : (
        canChange && (
          <Button
            label={t.roster.add}
            icon={UserPlus}
            variant="outline"
            onPress={() => openForm('new')}
          />
        )
      )}
    </View>
  );
}

function RosterRow({
  entry,
  roster,
  onEdit,
}: {
  readonly entry: RosterEntry;
  readonly roster: RosterController;
  readonly onEdit: () => void;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  return (
    <View
      testID={`roster-${entry.userId}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}
    >
      <View style={{ flex: 1, gap: spacing[1] }}>
        <Strong>{entry.displayName}</Strong>
        <Muted>{rosterFunctionNames(entry, t)}</Muted>
        <Badge label={t.roster.answers[entry.answer]} tone={TONE[entry.answer]} />
        {entry.reason && <Body style={{ fontSize: 14 }}>{t.roster.reasonIs(entry.reason)}</Body>}
      </View>
      {roster.canChange && (
        <ActionSheetButton
          label={t.roster.actionsOf(entry.displayName)}
          variant="ghost"
          disabled={roster.saving}
          actions={[
            { label: t.roster.change, icon: Pencil, onSelect: onEdit },
            {
              label: t.roster.remove,
              icon: UserMinus,
              danger: true,
              onSelect: () => void roster.remove(entry.userId),
            },
          ]}
        />
      )}
    </View>
  );
}
