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
import { RetreatMoments } from './retreat-moments';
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

/** Onde a música escolhida entra; `null` é o seletor fechado. */
type PickerTarget = {
  readonly moment: LiturgicalMoment | null;
  readonly momentName: string | null;
} | null;

const FREE_CHOICE = { moment: null, momentName: null } as const;

const actionFor = ({ moment, momentName }: NonNullable<PickerTarget>) =>
  momentName ? 'add-to-named-moment' : moment ? 'insert-by-moment' : 'add';

const EMPTY_MESSAGES: Readonly<Record<EventType, string>> = {
  mass: 'Comece pelos momentos abaixo ou busque no catálogo.',
  rehearsal: 'Monte a lista livre do ensaio.',
  retreat: 'Crie o primeiro momento do retiro e escolha as músicas.',
};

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
  const [target, setTarget] = useState<PickerTarget>(null);
  const { draft, failure, notice, pending } = editor;
  const notices = useApiMode() === 'demo' ? DEMO_NOTICES : NOTICES;
  const lookup = useSongDetails(draft.items.map((item) => item.songId));
  const used = new Set(draft.items.map((item) => item.moment));
  const missing = eventType === 'mass' ? massMoments(day).filter((m) => !used.has(m)) : [];

  const add = (detail: SongDetail, to: NonNullable<PickerTarget>) =>
    editor.dispatch({
      type: actionFor(to),
      item: {
        itemKey: createItemKey(),
        songId: detail.song.id,
        songVersionId: detail.latest.id,
        moment: to.moment,
        momentName: to.momentName,
        eventKey: detail.latest.originalKey,
        referenceUrl: null,
      },
    });

  return (
    <View style={{ gap: spacing[3] }}>
      <PublicationStatus editor={editor} />
      {draft.items.length === 0 && (
        <EmptyState title="Nenhuma música no repertório" message={EMPTY_MESSAGES[eventType]} />
      )}
      {eventType === 'retreat' ? (
        <RetreatMoments
          editor={editor}
          lookup={lookup}
          onAddSong={(momentName) => setTarget({ moment: null, momentName })}
        />
      ) : (
        <>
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
          <Button
            label="Adicionar música"
            variant="outline"
            onPress={() => setTarget(FREE_CHOICE)}
          />
        </>
      )}
      {missing.length > 0 && <Heading>Momentos sem música</Heading>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {missing.map((moment) => (
          <Button
            key={moment}
            label={momentLabels[moment]}
            accessibilityLabel={`Adicionar em ${momentLabels[moment]}`}
            variant="outline"
            onPress={() => setTarget({ moment, momentName: null })}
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
      {target && (
        <SongPicker
          date={date}
          moment={target.moment}
          momentName={target.momentName}
          onPick={(detail) => add(detail, target)}
          onClose={() => setTarget(null)}
        />
      )}
    </View>
  );
}
