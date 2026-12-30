import type { SongDetail } from '@missa/api-client';
import {
  momentLabel,
  type SetlistEditorController,
  useApiMode,
  useCreateItemKey,
  useSongDetails,
  useMessages,
} from '@missa/app-core';
import {
  draftMoments,
  emptyMoments,
  hasNamedMoments,
  momentsTypeOf,
  songThemeOfEvent,
  type EventType,
  type LiturgicalDay,
  type LiturgicalMoment,
} from '@missa/domain';
import { Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { useScreenFooter, useScreenNotice } from '../../ui/screen';
import { EmptyState, ErrorState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { NamedMoments } from './named-moments';
import { MassMoments, MomentsPanel } from './mass-moments';
import { SetlistItemRow } from './setlist-item';
import { SetlistTemplates } from './setlist-templates';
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

/** O que o rascunho guarda e o que os músicos veem agora (RF16). */
function PublicationSummary({
  editor,
  alone,
}: {
  editor: SetlistEditorController;
  alone: boolean;
}) {
  const t = useMessages();
  const published = editor.server?.published;
  const draft = editor.isDirty ? t.setlist.draftUnsaved : t.setlist.draftUpToDate;
  const audience = alone
    ? published
      ? t.setlist.alonePublished(published.number)
      : t.setlist.aloneNotPublished
    : !published
      ? t.setlist.musiciansSeeNothing
      : editor.publicationOutdated
        ? t.setlist.musiciansStillSee(published.number)
        : t.setlist.musiciansSee(published.number);
  return <Muted accessibilityLiveRegion="polite">{`${draft} ${audience}`}</Muted>;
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
  const leftOut = emptyMoments(draft).map((name) => momentLabel(t, draft.momentsType, name));
  return (
    <ConfirmButton
      label={t.setlist.publish}
      title={t.setlist.publish}
      message={[
        t.setlist.revisionConfirmation(next, alone),
        ...(leftOut.length > 0 ? [t.setlist.momentsLeftOut(leftOut)] : []),
        ...(demo ? [t.setlist.simulatedPublication] : []),
      ].join(' ')}
      confirmLabel={demo ? t.setlist.publishSimulatedConfirm : t.setlist.publishConfirm}
      disabled={pending || draft.items.length === 0 || !publicationOutdated}
      // Uma chave por confirmação: reenviar não cria outra revisão.
      onConfirm={() => void editor.publish(createItemKey())}
    />
  );
}

/** A barra do fim: o estado do rascunho, salvar e publicar. */
function PublicationBar({ editor, alone }: { editor: SetlistEditorController; alone: boolean }) {
  const t = useMessages();
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      <PublicationSummary editor={editor} alone={alone} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        <Button
          label={t.setlist.saveDraft}
          variant="outline"
          grow
          disabled={editor.pending}
          onPress={() => void editor.save()}
        />
        <PublishAction editor={editor} alone={alone} />
      </View>
    </View>
  );
}

export function SetlistEditor({ editor, eventType, date, day, alone }: SetlistEditorProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const createItemKey = useCreateItemKey();
  const [target, setTarget] = useState<PickerTarget>(null);
  const { draft, failure, notice } = editor;
  const moments = momentsTypeOf(eventType, draft);
  const named = moments === 'mass' ? null : moments;
  const demo = useApiMode() === 'demo';
  const notices = {
    saved: t.setlist.saved,
    reused: t.setlist.reused,
    'template-applied': t.setlist.templateApplied,
    published: demo ? t.setlist.publishedSimulated : t.setlist.published,
  };
  // Salvar e publicar ficam presos ao pé da tela, à mão no fim de uma lista longa.
  useScreenNotice(notice ? notices[notice] : null);
  const pinned = useScreenFooter(<PublicationBar editor={editor} alone={alone} />);
  const lookup = useSongDetails(draft.items.map((item) => item.songId));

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
      {draftMoments(draft).length === 0 && (
        <EmptyState title={t.setlist.emptyTitle} message={t.setlist.empty[eventType]} />
      )}
      <SetlistTemplates editor={editor} eventType={eventType} />
      {moments === 'mass' && (
        <MassMoments
          editor={editor}
          day={day}
          lookup={lookup}
          onAddSong={(moment) => setTarget({ moment, momentName: null })}
          chosen={eventType !== 'mass'}
        />
      )}
      {moments === null && draft.items.length > 0 && (
        <MomentsPanel>
          {draft.items.map((item, index) => (
            <SetlistItemRow
              key={item.itemKey}
              item={item}
              position={index + 1}
              isFirst={index === 0}
              isLast={index === draft.items.length - 1}
              lookup={lookup(item.songId)}
              dispatch={editor.dispatch}
            />
          ))}
        </MomentsPanel>
      )}
      {named && (
        <NamedMoments
          eventType={named}
          editor={editor}
          lookup={lookup}
          onAddSong={(momentName) => setTarget({ moment: null, momentName })}
        />
      )}
      {/* No ensaio, uma música pode ficar sem momento, como a do aquecimento. */}
      {!hasNamedMoments(eventType) && (
        <View style={{ alignSelf: 'flex-start' }}>
          <Button
            label={t.setlist.addSong}
            variant="outline"
            icon={Plus}
            onPress={() => setTarget(FREE_CHOICE)}
          />
        </View>
      )}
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
      {!pinned && <PublicationBar editor={editor} alone={alone} />}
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
