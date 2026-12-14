'use client';

import type { SongDetail } from '@missa/api-client';
import {
  massMoments,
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
  type SetlistEditorController,
  useApiMode,
  useCreateItemKey,
  useSongDetails,
  useMessages,
} from '@missa/app-core';
import { PublishDialog } from './publish-dialog';
import { RetreatMoments } from './retreat-moments';
import { SetlistItemRow } from './setlist-item-row';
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

function EmptyMoments({ editor, date, day }: Omit<SetlistEditorProps, 'eventType' | 'alone'>) {
  const t = useMessages();
  const newItem = useNewItem();
  const used = new Set(editor.draft.items.map((item) => item.moment));
  const missing = massMoments(day).filter((moment) => !used.has(moment));
  if (missing.length === 0) return null;
  return (
    <section className="grid gap-2" aria-labelledby="moments-title">
      <h3 id="moments-title" className="text-base">
        {t.setlist.momentsWithoutSong}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {missing.map((moment) => (
          <li key={moment}>
            <SongPicker
              date={date}
              moment={moment}
              onPick={(detail) =>
                editor.dispatch({ type: 'insert-by-moment', item: newItem(detail, moment) })
              }
              trigger={
                <Button variant="outline" size="sm" aria-label={t.setlist.addIn(t.moments[moment])}>
                  <Plus aria-hidden size={16} />
                  {t.moments[moment]}
                </Button>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PublicationStatus({ editor }: { editor: SetlistEditorController }) {
  const t = useMessages();
  const published = editor.server?.published;
  return (
    <div className="flex flex-wrap gap-2">
      <span className={published ? 'badge badge-success' : 'badge'}>
        {published ? t.setlist.publishedRevision(published.number) : t.setlist.notPublished}
      </span>
      {editor.publicationOutdated && published && (
        <span className="badge badge-warning">{t.setlist.unpublishedChanges}</span>
      )}
      {editor.isDirty && <span className="badge">{t.setlist.unsavedDraft}</span>}
    </div>
  );
}

export function SetlistEditor({ editor, eventType, date, day, alone }: SetlistEditorProps) {
  const t = useMessages();
  const { draft, server, failure, notice, pending } = editor;
  const demo = useApiMode() === 'demo';
  const notices = {
    saved: t.setlist.saved,
    reused: t.setlist.reused,
    published: demo ? t.setlist.publishedSimulated : t.setlist.published,
  };
  const lookup = useSongDetails(draft.items.map((item) => item.songId));
  const newItem = useNewItem();

  return (
    <div className="grid gap-5">
      <PublicationStatus editor={editor} />
      {draft.items.length === 0 ? (
        <EmptyState title={t.setlist.emptyTitle} message={t.setlist.empty[eventType]} />
      ) : eventType === 'retreat' ? null : (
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
            />
          ))}
        </ol>
      )}
      {eventType === 'retreat' ? (
        <RetreatMoments
          editor={editor}
          date={date}
          lookup={lookup}
          newItem={(detail) => newItem(detail, null)}
        />
      ) : (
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
      {eventType === 'mass' && <EmptyMoments editor={editor} date={date} day={day} />}
      {failure !== null && (
        <div className="grid justify-items-start gap-2">
          <ErrorState error={failure} />
          <Button variant="outline" size="sm" onClick={() => void editor.discard()}>
            {t.setlist.discardAndReload}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button variant="outline" disabled={pending} onClick={() => void editor.save()}>
          {t.setlist.saveDraft}
        </Button>
        {server?.canPublish ? (
          <PublishDialog
            alone={alone}
            nextRevision={(server.published?.number ?? 0) + 1}
            disabled={pending || draft.items.length === 0 || !editor.publicationOutdated}
            onConfirm={(key) => void editor.publish(key)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t.setlist.cannotPublish}</p>
        )}
        {notice && <StatusMessage>{notices[notice]}</StatusMessage>}
      </div>
    </div>
  );
}
