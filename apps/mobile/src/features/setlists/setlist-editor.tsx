import type { SongDetail } from '@missa/api-client';
import {
  type SetlistEditorController,
  useApiMode,
  useCreateItemKey,
  useSongDetails,
  useMessages,
} from '@missa/app-core';
import {
  massMoments,
  songThemeOfEvent,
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
import { useScreenNotice } from '../../ui/screen';
import { EmptyState, ErrorState } from '../../ui/states';
import { Heading, Muted } from '../../ui/text';
import { RetreatMoments } from './retreat-moments';
import { SetlistItemCard } from './setlist-item';
import { SongPicker } from './song-picker';

interface SetlistEditorProps {
  readonly editor: SetlistEditorController;
  readonly eventType: EventType;
  readonly date: string;
  readonly day: LiturgicalDay | null;
  /** Repertório de um espaço pessoal (ADR-028). */
  readonly alone: boolean;
}

/** Onde a música escolhida entra; `null` é o seletor fechado. */
type PickerTarget = {
  readonly moment: LiturgicalMoment | null;
  readonly momentName: string | null;
} | null;

const FREE_CHOICE = { moment: null, momentName: null } as const;

const actionFor = ({ moment, momentName }: NonNullable<PickerTarget>) =>
  momentName ? 'add-to-named-moment' : moment ? 'insert-by-moment' : 'add';

function PublicationStatus({ editor }: { editor: SetlistEditorController }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const published = editor.server?.published;
  return (
    <View style={{ gap: spacing[2] }}>
      <Badge
        tone={published ? 'success' : 'neutral'}
        label={published ? t.setlist.publishedRevision(published.number) : t.setlist.notPublished}
      />
      {editor.publicationOutdated && published && (
        <Badge label={t.setlist.unpublishedChanges} tone="warning" />
      )}
      {editor.isDirty && <Badge label={t.setlist.unsavedDraft} />}
    </View>
  );
}

function PublishAction({ editor, alone }: { editor: SetlistEditorController; alone: boolean }) {
  const t = useMessages();
  const createItemKey = useCreateItemKey();
  const demo = useApiMode() === 'demo';
  const { server, pending, draft, publicationOutdated } = editor;
  if (!server?.canPublish) {
    return <Muted>{t.setlist.cannotPublish}</Muted>;
  }
  const next = (server.published?.number ?? 0) + 1;
  return (
    <ConfirmButton
      label={t.setlist.publish}
      title={t.setlist.publish}
      message={`${t.setlist.revisionConfirmation(next, alone)}${
        demo ? ` ${t.setlist.simulatedPublication}` : ''
      }`}
      confirmLabel={demo ? t.setlist.publishSimulatedConfirm : t.setlist.publishConfirm}
      disabled={pending || draft.items.length === 0 || !publicationOutdated}
      // Uma chave por confirmação: reenviar não cria outra revisão.
      onConfirm={() => void editor.publish(createItemKey())}
    />
  );
}

export function SetlistEditor({ editor, eventType, date, day, alone }: SetlistEditorProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const createItemKey = useCreateItemKey();
  const [target, setTarget] = useState<PickerTarget>(null);
  const { draft, failure, notice, pending } = editor;
  const demo = useApiMode() === 'demo';
  const notices = {
    saved: t.setlist.saved,
    reused: t.setlist.reused,
    published: demo ? t.setlist.publishedSimulated : t.setlist.published,
  };
  // Salvar e publicar são botões no fim de uma tela longa: a confirmação não pode rolar.
  useScreenNotice(notice ? notices[notice] : null);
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
      },
    });

  return (
    <View style={{ gap: spacing[3] }}>
      <PublicationStatus editor={editor} />
      {draft.items.length === 0 && (
        <EmptyState title={t.setlist.emptyTitle} message={t.setlist.empty[eventType]} />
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
            label={t.setlist.addSong}
            variant="outline"
            onPress={() => setTarget(FREE_CHOICE)}
          />
        </>
      )}
      {missing.length > 0 && <Heading>{t.setlist.momentsWithoutSong}</Heading>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {missing.map((moment) => (
          <Button
            key={moment}
            label={t.moments[moment]}
            accessibilityLabel={t.setlist.addIn(t.moments[moment])}
            variant="outline"
            onPress={() => setTarget({ moment, momentName: null })}
          />
        ))}
      </View>
      {failure !== null && (
        <>
          <ErrorState error={failure} />
          <Button
            label={t.setlist.discardAndReload}
            variant="outline"
            onPress={() => void editor.discard()}
          />
        </>
      )}
      <Button
        label={t.setlist.saveDraft}
        variant="outline"
        disabled={pending}
        onPress={() => void editor.save()}
      />
      <PublishAction editor={editor} alone={alone} />
      {target && (
        <SongPicker
          date={date}
          moment={target.moment}
          momentName={target.momentName}
          theme={songThemeOfEvent(eventType)}
          onPick={(detail) => add(detail, target)}
          onClose={() => setTarget(null)}
        />
      )}
    </View>
  );
}
