'use client';

import type { SongDetail } from '@missa/api-client';
import {
  draftMoments,
  emptyMoments,
  hasNamedMoments,
  momentsTypeOf,
  songThemeOfEvent,
  type EventType,
  type LiturgicalDay,
  type LiturgicalMoment,
  type SetlistItem,
} from '@missa/domain';
import { Plus } from 'lucide-react';
import { EmptyState, ErrorState, StatusMessage } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  momentLabel,
  type SetlistEditorController,
  useApiMode,
  useCreateItemKey,
  useSongDetails,
  useMessages,
} from '@missa/app-core';
import { PublishDialog } from './publish-dialog';
import { MassMoments } from './mass-moments';
import { NamedMoments } from './named-moments';
import { SetlistItemRow } from './setlist-item-row';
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

/** Cria itens com a versão mais recente da música e o seu tom original. */
function useNewItem() {
  const createItemKey = useCreateItemKey();
  return (detail: SongDetail, moment: LiturgicalMoment | null): SetlistItem => ({
    itemKey: createItemKey(),
    songId: detail.song.id,
    songVersionId: detail.latest.id,
    moment,
    momentName: null,
    eventKey: detail.latest.originalKey,
  });
}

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
  return (
    <p className="min-w-[12rem] flex-1 text-sm text-muted-foreground">
      {draft} {audience}
    </p>
  );
}

export function SetlistEditor({ editor, eventType, date, day, alone }: SetlistEditorProps) {
  const t = useMessages();
  const { draft, server, failure, notice, pending } = editor;
  const demo = useApiMode() === 'demo';
  const notices = {
    saved: t.setlist.saved,
    reused: t.setlist.reused,
    'template-applied': t.setlist.templateApplied,
    published: demo ? t.setlist.publishedSimulated : t.setlist.published,
  };
  const lookup = useSongDetails(draft.items.map((item) => item.songId));
  const newItem = useNewItem();
  const moments = momentsTypeOf(eventType, draft);
  const named = moments === 'mass' ? null : moments;

  return (
    <div className="grid gap-5">
      {draftMoments(draft).length === 0 && (
        <EmptyState title={t.setlist.emptyTitle} message={t.setlist.empty[eventType]} />
      )}
      <SetlistTemplates editor={editor} eventType={eventType} />
      {moments === 'mass' && (
        <MassMoments
          editor={editor}
          date={date}
          day={day}
          lookup={lookup}
          newItem={newItem}
          chosen={eventType !== 'mass'}
        />
      )}
      {moments === null && draft.items.length > 0 && (
        <ol aria-label={t.setlist.title} className="panel divided px-4">
          {draft.items.map((item, index) => (
            <SetlistItemRow
              key={item.itemKey}
              item={item}
              position={index + 1}
              isFirst={index === 0}
              isLast={index === draft.items.length - 1}
              lookup={lookup(item.songId)}
              dispatch={editor.dispatch}
              headingLevel="h3"
            />
          ))}
        </ol>
      )}
      {named && (
        <NamedMoments
          eventType={named}
          editor={editor}
          date={date}
          lookup={lookup}
          newItem={(detail) => newItem(detail, null)}
        />
      )}
      {/* No ensaio, uma música pode ficar sem momento, como a do aquecimento. */}
      {!hasNamedMoments(eventType) && (
        <div>
          <SongPicker
            date={date}
            moment={null}
            theme={songThemeOfEvent(eventType)}
            onPick={(detail) => editor.dispatch({ type: 'add', item: newItem(detail, null) })}
            trigger={
              <Button variant="outline">
                <Plus aria-hidden size={18} />
                {t.setlist.addSong}
              </Button>
            }
          />
        </div>
      )}
      {failure !== null && (
        <div className="grid justify-items-start gap-2">
          <ErrorState error={failure} />
          <Button variant="outline" size="sm" onClick={() => void editor.discard()}>
            {t.setlist.discardAndReload}
          </Button>
        </div>
      )}
      {/* No celular a barra fica presa no pé da tela, à mão no fim de uma lista longa. */}
      <div className="flex flex-wrap items-center gap-3 border-t border-border bg-background py-3 max-lg:sticky max-lg:bottom-0 max-lg:z-10 max-lg:-mx-4 max-lg:px-4 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] md:max-lg:-mx-8 md:max-lg:px-8 lg:pt-4">
        <PublicationSummary editor={editor} alone={alone} />
        <Button variant="outline" disabled={pending} onClick={() => void editor.save()}>
          {t.setlist.saveDraft}
        </Button>
        {server?.canPublish ? (
          <PublishDialog
            alone={alone}
            leftOut={emptyMoments(draft).map((name) => momentLabel(t, moments, name))}
            nextRevision={(server.published?.number ?? 0) + 1}
            disabled={pending || draft.items.length === 0 || !editor.publicationOutdated}
            onConfirm={(key) => void editor.publish(key)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t.setlist.cannotPublish}</p>
        )}
        {notice && (
          <div className="basis-full">
            <StatusMessage>{notices[notice]}</StatusMessage>
          </div>
        )}
      </div>
    </div>
  );
}
