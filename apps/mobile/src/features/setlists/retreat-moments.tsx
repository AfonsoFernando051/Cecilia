import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import {
  groupByMoment,
  MOMENT_NAME_MAX_LENGTH,
  momentKey,
  normalizeMomentName,
  type MomentGroup,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Pencil } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Rubric } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { SetlistItemCard } from './setlist-item';

interface RetreatMomentsProps {
  readonly editor: SetlistEditorController;
  readonly lookup: (songId: string) => SongLookup;
  /** Abre o catálogo para colocar uma música no momento. */
  readonly onAddSong: (momentName: string) => void;
}

/** Momentos com nome livre, cada um com quantas músicas precisar (ADR-025). */
export function RetreatMoments(props: RetreatMomentsProps) {
  const { editor, onAddSong } = props;
  const { spacing } = useTheme();
  const groups = groupByMoment(editor.draft.items);
  const [name, setName] = useState('');
  const typed = normalizeMomentName(name);

  return (
    <View style={{ gap: spacing[4] }}>
      {groups.map((group, index) => (
        <Moment
          key={group.momentName ?? group.items[0]?.itemKey}
          {...props}
          group={group}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
        />
      ))}
      <TextField
        label="Nome do novo momento"
        placeholder="Ex.: Adoração"
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        onChangeText={setName}
      />
      <Button
        label="Escolher a primeira música"
        variant="outline"
        disabled={!typed}
        onPress={() => {
          onAddSong(typed);
          setName('');
        }}
      />
    </View>
  );
}

interface MomentProps extends RetreatMomentsProps {
  readonly group: MomentGroup;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

function Moment({ group, isFirst, isLast, editor, lookup, onAddSong }: MomentProps) {
  const { momentName } = group;
  const { spacing } = useTheme();
  const [renaming, setRenaming] = useState(false);
  const title = momentName ?? 'Sem momento';
  const position = (item: SetlistItem) => editor.draft.items.indexOf(item) + 1;

  return (
    <View testID={`moment-${title}`} style={{ gap: spacing[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <View style={{ flex: 1 }} accessibilityRole="header">
          <Rubric testID="moment-title">{title}</Rubric>
        </View>
        {momentName !== null && (
          <>
            <Button
              label={`Renomear o momento ${momentName}`}
              variant="outline"
              icon={Pencil}
              iconOnly
              onPress={() => setRenaming(true)}
            />
            <Button
              label={`Subir o momento ${momentName}`}
              variant="outline"
              icon={ArrowUp}
              iconOnly
              disabled={isFirst}
              onPress={() => editor.dispatch({ type: 'move-moment', momentName, offset: -1 })}
            />
            <Button
              label={`Descer o momento ${momentName}`}
              variant="outline"
              icon={ArrowDown}
              iconOnly
              disabled={isLast}
              onPress={() => editor.dispatch({ type: 'move-moment', momentName, offset: 1 })}
            />
          </>
        )}
      </View>
      {renaming && momentName !== null && (
        <RenameMoment momentName={momentName} editor={editor} onClose={() => setRenaming(false)} />
      )}
      {group.items.map((item, index) => (
        <SetlistItemCard
          key={item.itemKey}
          item={item}
          position={position(item)}
          isFirst={index === 0}
          isLast={index === group.items.length - 1}
          lookup={lookup(item.songId)}
          dispatch={editor.dispatch}
          inNamedMoment
        />
      ))}
      {momentName !== null && (
        <Button
          label="Adicionar música"
          accessibilityLabel={`Adicionar música em ${momentName}`}
          variant="outline"
          onPress={() => onAddSong(momentName)}
        />
      )}
    </View>
  );
}

function RenameMoment({
  momentName,
  editor,
  onClose,
}: {
  momentName: string;
  editor: SetlistEditorController;
  onClose: () => void;
}) {
  const { spacing } = useTheme();
  const [name, setName] = useState(momentName);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const key = momentKey(normalizeMomentName(name));
    if (!key) return setError('Informe o nome do momento.');
    const taken =
      key !== momentKey(momentName) &&
      editor.draft.items.some((item) => momentKey(item.momentName) === key);
    if (taken) return setError('Já existe um momento com esse nome.');
    editor.dispatch({ type: 'rename-moment', from: momentName, to: name });
    onClose();
  };

  return (
    <View style={{ gap: spacing[2] }}>
      <TextField
        label={`Novo nome de ${momentName}`}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        error={error}
        onChangeText={setName}
      />
      <Button label="Salvar nome" onPress={save} />
      <Button label="Cancelar" variant="ghost" onPress={onClose} />
    </View>
  );
}
