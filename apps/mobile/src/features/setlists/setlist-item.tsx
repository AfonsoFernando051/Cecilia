import type { SongLookup } from '@missa/app-core';
import { publishedSheet, songSheets, useCreateItemKey, useMessages } from '@missa/app-core';
import {
  LITURGICAL_MOMENTS,
  type LiturgicalMoment,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  Copy,
  FileMusic,
  LibraryBig,
  Trash2,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { ActionSheetButton } from '../../ui/action-sheet';
import { CapoControl } from '../../ui/capo-control';
import { KeyStepper } from '../../ui/key-stepper';
import { ListenSheet } from '../../ui/listen-sheet';
import { OptionSheet } from '../../ui/option-sheet';
import { useSongNavigation } from './song-navigation';
import { SongTitle, titleOf } from './song-title';

const NO_MOMENT = 'none';
type MomentValue = LiturgicalMoment | typeof NO_MOMENT;

/** O número da música no repertório, em dois dígitos como na folha impressa. É desenho. */
export function ItemNumber({ position }: { position: number }) {
  const { colors } = useTheme();
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 28,
        paddingTop: 12,
        color: colors.rubric,
        fontFamily: fonts.monoBold,
        fontSize: 14,
      }}
    >
      {String(position).padStart(2, '0')}
    </Text>
  );
}

/** A linha de uma música: o número e o título; embaixo, o que se faz com ela. */
export function ItemLine({
  position,
  first,
  children,
}: {
  position: number;
  /** A primeira linha do grupo não tem o filete de cima. */
  first: boolean;
  children: ReactNode;
}) {
  const { colors, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: spacing[2],
        paddingVertical: spacing[2],
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.border,
      }}
    >
      <ItemNumber position={position} />
      <View style={{ flex: 1, gap: spacing[1] }}>{children}</View>
    </View>
  );
}

interface SetlistItemRowProps {
  readonly item: SetlistItem;
  readonly position: number;
  /** Primeira ou última do seu momento (ou da lista livre). */
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly lookup: SongLookup;
  readonly dispatch: (action: SetlistDraftAction) => void;
  /** Na missa: subir e descer ficam dentro do momento, que pode ser trocado. */
  readonly massMoment?: boolean;
}

/** Uma música do rascunho: ouvir e tom à vista; o resto atrás das reticências. */
export function SetlistItemRow(props: SetlistItemRowProps) {
  const t = useMessages();
  const { item, position, isFirst, isLast, lookup, dispatch, massMoment = false } = props;
  const { spacing } = useTheme();
  const createItemKey = useCreateItemKey();
  const { openInLibrary } = useSongNavigation();
  const [changingMoment, setChangingMoment] = useState(false);
  const [changingSheet, setChangingSheet] = useState(false);
  const sheets = lookup.status === 'ready' ? songSheets(lookup.detail) : [];
  const title = titleOf(lookup, t);
  const { itemKey } = item;
  const move = massMoment ? 'move-in-moment' : 'move';
  const originalKey =
    (lookup.status === 'ready'
      ? publishedSheet(lookup.detail, item.songVersionId)?.originalKey
      : undefined) ?? item.eventKey;
  const momentOptions: ReadonlyArray<{ value: MomentValue; label: string }> = [
    { value: NO_MOMENT, label: t.setlist.noMoment },
    ...LITURGICAL_MOMENTS.map((moment) => ({ value: moment, label: t.moments[moment] })),
  ];
  const changeMoment = (value: MomentValue) => {
    const next = value === NO_MOMENT ? null : value;
    if (next === item.moment) return;
    // Vai para o fim do novo momento, na ordem da missa.
    dispatch({ type: 'remove', itemKey });
    dispatch({ type: 'insert-by-moment', item: { ...item, moment: next } });
  };

  return (
    <ItemLine position={position} first={isFirst}>
      <SongTitle lookup={lookup} item={item} />
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}
      >
        {lookup.status === 'ready' && (
          <ListenSheet links={lookup.detail.song.links} songTitle={title} />
        )}
        <KeyStepper
          label={t.setlist.keyOf(title)}
          value={item.eventKey}
          originalKey={originalKey}
          onChange={(key) => dispatch({ type: 'set-key', itemKey, key })}
        />
        <CapoControl
          accessibleLabel={t.setlist.capoOf(title)}
          soundKey={item.eventKey}
          value={item.capo ?? 0}
          onChange={(capo) => dispatch({ type: 'set-capo', itemKey, capo })}
        />
        <ActionSheetButton
          label={t.setlist.itemActions(title)}
          variant="ghost"
          actions={[
            {
              label: t.setlist.actions.moveUp,
              accessibilityLabel: t.setlist.moveUp(title),
              icon: ArrowUp,
              disabled: isFirst,
              onSelect: () => dispatch({ type: move, itemKey, offset: -1 }),
            },
            {
              label: t.setlist.actions.moveDown,
              accessibilityLabel: t.setlist.moveDown(title),
              icon: ArrowDown,
              disabled: isLast,
              onSelect: () => dispatch({ type: move, itemKey, offset: 1 }),
            },
            {
              label: t.setlist.actions.repeat,
              accessibilityLabel: t.setlist.repeat(title),
              icon: Copy,
              onSelect: () => dispatch({ type: 'repeat', itemKey, newItemKey: createItemKey() }),
            },
            ...(massMoment
              ? [
                  {
                    label: t.setlist.actions.changeMoment,
                    accessibilityLabel: t.setlist.changeMomentOf(title),
                    icon: ArrowRightLeft,
                    onSelect: () => setChangingMoment(true),
                  },
                ]
              : []),
            ...(sheets.length > 1
              ? [
                  {
                    label: t.sheets.change,
                    accessibilityLabel: t.sheets.changeOf(title),
                    icon: FileMusic,
                    onSelect: () => setChangingSheet(true),
                  },
                ]
              : []),
            ...(lookup.status === 'ready'
              ? [
                  {
                    label: t.setlist.actions.openInLibrary,
                    accessibilityLabel: t.setlist.openInLibrary(title),
                    icon: LibraryBig,
                    onSelect: () => openInLibrary(item),
                  },
                ]
              : []),
            {
              label: t.setlist.actions.remove,
              accessibilityLabel: t.setlist.remove(title),
              icon: Trash2,
              danger: true,
              onSelect: () => dispatch({ type: 'remove', itemKey }),
            },
          ]}
        />
      </View>
      <OptionSheet
        title={t.sheets.changeOf(title)}
        visible={changingSheet}
        value={item.songVersionId}
        options={sheets.map(({ id, kind, originalKey: key }) => ({
          value: id,
          label: `${t.sheets.views[kind]} · ${t.library.originalKey(key)}`,
        }))}
        onSelect={(songVersionId) =>
          songVersionId !== item.songVersionId &&
          dispatch({ type: 'set-version', itemKey, songVersionId })
        }
        onClose={() => setChangingSheet(false)}
      />
      <OptionSheet
        title={t.setlist.changeMomentOf(title)}
        visible={changingMoment}
        value={item.moment ?? NO_MOMENT}
        options={momentOptions}
        onSelect={changeMoment}
        onClose={() => setChangingMoment(false)}
      />
    </ItemLine>
  );
}
