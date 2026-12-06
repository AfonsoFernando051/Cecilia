import type { SongDetail } from '@missa/api-client';
import {
  type SetlistEditorController,
  useApiMode,
  useCreateItemKey,
  useSongDetails,
} from '@missa/app-core';
import {
  massMoments,
  momentLabels,
  type EventType,
  type LiturgicalDay,
  type LiturgicalMoment,
} from '@missa/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { EmptyState, ErrorState, StatusMessage } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { SetlistItemCard } from './setlist-item';
import { SongPicker } from './song-picker';

const NOTICES = {
  saved: 'Rascunho salvo.',
  published: 'Repertório publicado.',
} as const;

const DEMO_NOTICES = { ...NOTICES, published: 'Repertório publicado (simulado).' } as const;

interface SetlistEditorProps {
  readonly editor: SetlistEditorController;
  readonly eventType: EventType;
  readonly date: string;
  readonly day: LiturgicalDay | null;
}

/** `null`: escolha livre; `undefined`: seletor fechado. */
type PickerTarget = LiturgicalMoment | null | undefined;

function PublicationStatus({ editor }: { editor: SetlistEditorController }) {
  const { spacing } = useTheme();
  const published = editor.server?.published;
  return (
    <View style={{ gap: spacing[2] }}>
      <Badge
        tone={published ? 'success' : 'neutral'}
        label={published ? `Publicado: revisão ${published.number}` : 'Ainda não publicado'}
      />
      {editor.publicationOutdated && published && (
        <Badge label="Alterações não publicadas" tone="warning" />
      )}
      {editor.isDirty && <Badge label="Rascunho não salvo" />}
    </View>
  );
}

function PublishAction({ editor }: { editor: SetlistEditorController }) {
  const createItemKey = useCreateItemKey();
  const demo = useApiMode() === 'demo';
  const { server, pending, draft, publicationOutdated } = editor;
  if (!server?.canPublish) {
    return <Muted>Seu papel permite editar, mas não pode publicar. Peça à coordenação.</Muted>;
  }
  const next = (server.published?.number ?? 0) + 1;
  return (
    <ConfirmButton
      label="Publicar repertório"
      title="Publicar repertório"
      message={`Cria a revisão ${next}, visível aos membros. A anterior não muda.${
        demo ? ' Publicação simulada.' : ''
      }`}
      confirmLabel={demo ? 'Publicar (simulado)' : 'Publicar'}
      disabled={pending || draft.items.length === 0 || !publicationOutdated}
      // Uma chave por confirmação: reenviar não cria outra revisão.
      onConfirm={() => void editor.publish(createItemKey())}
    />
  );
}

export function SetlistEditor({ editor, eventType, date, day }: SetlistEditorProps) {
  const { spacing } = useTheme();
  const createItemKey = useCreateItemKey();
  const [target, setTarget] = useState<PickerTarget>(undefined);
  const { draft, failure, notice, pending } = editor;
  const notices = useApiMode() === 'demo' ? DEMO_NOTICES : NOTICES;
  const lookup = useSongDetails(draft.items.map((item) => item.songId));
  const used = new Set(draft.items.map((item) => item.moment));
  const missing = eventType === 'mass' ? massMoments(day).filter((m) => !used.has(m)) : [];

  const add = (detail: SongDetail, moment: LiturgicalMoment | null) =>
    editor.dispatch({
      type: moment ? 'insert-by-moment' : 'add',
      item: {
        itemKey: createItemKey(),
        songId: detail.song.id,
        songVersionId: detail.latest.id,
        moment,
        eventKey: detail.latest.originalKey,
      },
    });

  return (
    <View style={{ gap: spacing[3] }}>
      <PublicationStatus editor={editor} />
      {draft.items.length === 0 && (
        <EmptyState
          title="Nenhuma música no repertório"
          message={
            eventType === 'mass'
              ? 'Comece pelos momentos abaixo ou busque no catálogo.'
              : 'Monte a lista livre do ensaio.'
          }
        />
      )}
      {draft.items.map((item, index) => (
        <SetlistItemCard
          key={item.itemKey}
          item={item}
          position={index + 1}
          isFirst={index === 0}
          isLast={index === draft.items.length - 1}
          lookup={lookup(item.songId)}
          dispatch={editor.dispatch}
        />
      ))}
      <Button label="Adicionar música" variant="outline" onPress={() => setTarget(null)} />
      {missing.length > 0 && <Heading>Momentos sem música</Heading>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {missing.map((moment) => (
          <Button
            key={moment}
            label={momentLabels[moment]}
            accessibilityLabel={`Adicionar em ${momentLabels[moment]}`}
            variant="outline"
            onPress={() => setTarget(moment)}
          />
        ))}
      </View>
      {failure !== null && (
        <>
          <ErrorState error={failure} />
          <Button
            label="Descartar e recarregar"
            variant="outline"
            onPress={() => void editor.discard()}
          />
        </>
      )}
      <Button
        label="Salvar rascunho"
        variant="outline"
        disabled={pending}
        onPress={() => void editor.save()}
      />
      <PublishAction editor={editor} />
      {notice && <StatusMessage>{notices[notice]}</StatusMessage>}
      {target !== undefined && (
        <SongPicker
          date={date}
          moment={target}
          onPick={(detail) => add(detail, target)}
          onClose={() => setTarget(undefined)}
        />
      )}
    </View>
  );
}
