'use client';

import type { SongDetail } from '@missa/api-client';
import {
  groupByMoment,
  MOMENT_NAME_MAX_LENGTH,
  momentKey,
  normalizeMomentName,
  type MomentGroup,
  type SetlistItem,
} from '@missa/domain';
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import type { SetlistEditorController, SongLookup } from '@missa/app-core';
import { SetlistItemRow } from './setlist-item-row';
import { SongPicker } from './song-picker';

interface RetreatMomentsProps {
  readonly editor: SetlistEditorController;
  readonly date: string;
  readonly lookup: (songId: string) => SongLookup;
  readonly newItem: (detail: SongDetail) => SetlistItem;
}

/** Momentos com nome livre, cada um com quantas músicas precisar (ADR-025). */
export function RetreatMoments(props: RetreatMomentsProps) {
  const { editor, date, newItem } = props;
  const groups = groupByMoment(editor.draft.items);
  const [name, setName] = useState('');
  const typed = normalizeMomentName(name);

  const add = (momentName: string) => (detail: SongDetail) =>
    editor.dispatch({
      type: 'add-to-named-moment',
      item: { ...newItem(detail), momentName },
    });

  return (
    <div className="grid gap-4">
      {groups.map((group, index) => (
        <Moment
          key={group.momentName ?? group.items[0]?.itemKey}
          {...props}
          group={group}
          isFirst={index === 0}
          isLast={index === groups.length - 1}
          onPick={add}
        />
      ))}
      <section className="grid justify-items-start gap-2" aria-label="Novo momento">
        <TextField
          label="Nome do novo momento"
          placeholder="Ex.: Adoração"
          maxLength={MOMENT_NAME_MAX_LENGTH}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
        />
        <SongPicker
          date={date}
          moment={null}
          momentName={typed}
          onPick={(detail) => {
            add(typed)(detail);
            setName('');
          }}
          trigger={
            <Button variant="outline" disabled={!typed}>
              <Plus aria-hidden size={18} />
              Escolher a primeira música
            </Button>
          }
        />
      </section>
    </div>
  );
}

interface MomentProps extends RetreatMomentsProps {
  readonly group: MomentGroup;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onPick: (momentName: string) => (detail: SongDetail) => void;
}

function Moment({ group, isFirst, isLast, onPick, editor, date, lookup }: MomentProps) {
  const { momentName } = group;
  const [renaming, setRenaming] = useState(false);
  const titleId = useId();
  const title = momentName ?? 'Sem momento';
  const position = (item: SetlistItem) => editor.draft.items.indexOf(item) + 1;

  return (
    <section className="panel grid gap-2 p-4" aria-labelledby={titleId}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="rubric">
          {title}
        </h3>
        {momentName !== null && (
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Renomear o momento ${momentName}`}
              onClick={() => setRenaming(true)}
            >
              <Pencil aria-hidden size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Subir o momento ${momentName}`}
              disabled={isFirst}
              onClick={() => editor.dispatch({ type: 'move-moment', momentName, offset: -1 })}
            >
              <ArrowUp aria-hidden size={18} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Descer o momento ${momentName}`}
              disabled={isLast}
              onClick={() => editor.dispatch({ type: 'move-moment', momentName, offset: 1 })}
            >
              <ArrowDown aria-hidden size={18} />
            </Button>
          </div>
        )}
      </div>
      {renaming && momentName !== null && (
        <RenameMoment momentName={momentName} editor={editor} onClose={() => setRenaming(false)} />
      )}
      <ol aria-label={`Músicas de ${title}`} className="divided">
        {group.items.map((item, index) => (
          <SetlistItemRow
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
      </ol>
      {momentName !== null && (
        <SongPicker
          date={date}
          moment={null}
          momentName={momentName}
          onPick={onPick(momentName)}
          trigger={
            <Button
              variant="outline"
              size="sm"
              className="justify-self-start"
              aria-label={`Adicionar música em ${momentName}`}
            >
              <Plus aria-hidden size={16} />
              Adicionar música
            </Button>
          }
        />
      )}
    </section>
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
  const [name, setName] = useState(momentName);
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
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
    <form className="flex flex-wrap items-end gap-2" onSubmit={submit} noValidate>
      <TextField
        label={`Novo nome de ${momentName}`}
        maxLength={MOMENT_NAME_MAX_LENGTH}
        value={name}
        error={error}
        onChange={(e) => setName(e.currentTarget.value)}
      />
      <Button type="submit" size="sm">
        Salvar nome
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={onClose}>
        Cancelar
      </Button>
    </form>
  );
}
