'use client';

import type { SongDetail } from '@missa/api-client';
import {
  massMoments,
  momentLabels,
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
} from '@missa/app-core';
import { PublishDialog } from './publish-dialog';
import { RetreatMoments } from './retreat-moments';
import { SetlistItemRow } from './setlist-item-row';
import { SongPicker } from './song-picker';

const NOTICES = {
  saved: 'Rascunho salvo.',
  published: 'Repertório publicado.',
} as const;

const EMPTY_MESSAGES: Readonly<Record<EventType, string>> = {
  mass: 'Comece pelos momentos abaixo ou busque no catálogo.',
  rehearsal: 'Monte a lista livre do ensaio.',
  retreat: 'Crie o primeiro momento do retiro e escolha as músicas.',
};

const DEMO_NOTICES = { ...NOTICES, published: 'Repertório publicado (simulado).' } as const;

interface SetlistEditorProps {
  readonly editor: SetlistEditorController;
  readonly eventType: EventType;
  readonly date: string;
  readonly day: LiturgicalDay | null;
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
    referenceUrl: null,
  });
}

function EmptyMoments({ editor, date, day }: Omit<SetlistEditorProps, 'eventType'>) {
  const newItem = useNewItem();
  const used = new Set(editor.draft.items.map((item) => item.moment));
  const missing = massMoments(day).filter((moment) => !used.has(moment));
  if (missing.length === 0) return null;
  return (
    <section className="grid gap-2" aria-labelledby="moments-title">
      <h3 id="moments-title" className="text-base">
        Momentos sem música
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
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Adicionar em ${momentLabels[moment]}`}
                >
                  <Plus aria-hidden size={16} />
                  {momentLabels[moment]}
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
  const published = editor.server?.published;
  return (
    <div className="flex flex-wrap gap-2">
      <span className={published ? 'badge badge-success' : 'badge'}>
        {published ? `Publicado: revisão ${published.number}` : 'Ainda não publicado'}
      </span>
      {editor.publicationOutdated && published && (
        <span className="badge badge-warning">Alterações não publicadas</span>
      )}
      {editor.isDirty && <span className="badge">Rascunho não salvo</span>}
    </div>
  );
}

export function SetlistEditor({ editor, eventType, date, day }: SetlistEditorProps) {
  const { draft, server, failure, notice, pending } = editor;
  const notices = useApiMode() === 'demo' ? DEMO_NOTICES : NOTICES;
  const lookup = useSongDetails(draft.items.map((item) => item.songId));
  const newItem = useNewItem();

  return (
    <div className="grid gap-5">
      <PublicationStatus editor={editor} />
      {draft.items.length === 0 ? (
        <EmptyState title="Nenhuma música no repertório" message={EMPTY_MESSAGES[eventType]} />
      ) : eventType === 'retreat' ? null : (
        <ol aria-label="Repertório" className="panel divided px-4">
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
            onPick={(detail) => editor.dispatch({ type: 'add', item: newItem(detail, null) })}
            trigger={
              <Button variant="outline">
                <Plus aria-hidden size={18} />
                Adicionar música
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
            Descartar e recarregar
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <Button variant="outline" disabled={pending} onClick={() => void editor.save()}>
          Salvar rascunho
        </Button>
        {server?.canPublish ? (
          <PublishDialog
            nextRevision={(server.published?.number ?? 0) + 1}
            disabled={pending || draft.items.length === 0 || !editor.publicationOutdated}
            onConfirm={(key) => void editor.publish(key)}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Seu papel permite editar, mas não pode publicar. Peça à coordenação.
          </p>
        )}
        {notice && <StatusMessage>{notices[notice]}</StatusMessage>}
      </div>
    </div>
  );
}
