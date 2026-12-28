'use client';

import { shapeKey } from '@missa/chords';
import type { SharedSetlistDto } from '@missa/api-client';
import {
  formatInstant,
  isNotOpening,
  useFormatEventDate,
  useMessages,
  useSaveSharedAsPlaylist,
  useSharedSetlist,
} from '@missa/app-core';
import { momentTitle } from '@missa/domain';
import { CalendarPlus, ListMusic, Music } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Quem abriu o link sem conta: vê e toca, e entra para usar as músicas. */
interface Visitor {
  readonly onSignIn: () => void;
  readonly onCreateAccount: () => void;
}

/** O repertório que um link abre, para ver, tocar e, com uma conta, usar (BR40). */
export function SharedSetlistScreen({
  code,
  onPlay,
  visitor = null,
}: {
  code: string;
  onPlay: () => void;
  visitor?: Visitor | null;
}) {
  const t = useMessages();
  const shared = useSharedSetlist(code);
  if (shared.isPending) return <LoadingState label={t.sharedSetlist.opening} />;
  if (isNotOpening(shared.error)) {
    return (
      <EmptyState title={t.sharedSetlist.notFoundTitle} message={t.sharedSetlist.notFoundMessage} />
    );
  }
  if (shared.isError) {
    return <ErrorState error={shared.error} onRetry={() => void shared.refetch()} />;
  }
  return <SharedSetlistDetails shared={shared.data} onPlay={onPlay} visitor={visitor} />;
}

function SharedSetlistDetails({
  shared,
  onPlay,
  visitor,
}: {
  shared: SharedSetlistDto;
  onPlay: () => void;
  visitor: Visitor | null;
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const { event, source, items } = shared;
  return (
    <article className="grid gap-8">
      <PageHeader
        eyebrow={t.sharedSetlist.title}
        title={event.title}
        description={
          source.personal
            ? t.sharedSetlist.fromPerson(source.name)
            : t.sharedSetlist.from(source.name)
        }
      />
      <div className="grid gap-1 text-sm text-muted-foreground">
        <p className="text-[15px] font-semibold text-foreground">
          {t.eventTypes[event.type]} · {formatDate(event.startsAt, event.timezone, event.endDate)}
        </p>
        <p>
          {t.sharedSetlist.revision(
            shared.revision,
            formatInstant(shared.publishedAt, LOCAL_TIMEZONE, t),
          )}
        </p>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <Button onClick={onPlay}>
            <Music aria-hidden />
            {t.sharedSetlist.play}
          </Button>
        </div>
      )}
      <section className="grid gap-3" aria-labelledby="shared-songs-title">
        <h2 id="shared-songs-title">{t.sharedSetlist.songsHeading}</h2>
        {items.length === 0 ? (
          <p>{t.sharedSetlist.empty}</p>
        ) : (
          <ol aria-label={t.sharedSetlist.songsLabel} className="grid gap-2">
            {items.map((item) => (
              <li
                key={item.itemKey}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-2"
              >
                <div className="grid min-w-0 gap-0.5">
                  {momentTitle(item, t.moments) && (
                    <span className="rubric">{momentTitle(item, t.moments)}</span>
                  )}
                  <span className="font-semibold wrap-anywhere">{item.songTitle}</span>
                </div>
                <span className="font-mono text-sm">
                  {item.capo
                    ? t.capo.summary(item.eventKey, item.capo, shapeKey(item.eventKey, item.capo))
                    : t.sharedSetlist.keyOf(item.eventKey)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
      {items.length > 0 &&
        (visitor ? <InviteVisitor visitor={visitor} /> : <UseShared shared={shared} />)}
    </article>
  );
}

function InviteVisitor({ visitor }: { visitor: Visitor }) {
  const t = useMessages();
  return (
    <section className="panel grid gap-3 p-5" aria-labelledby="visitor-title">
      <h2 id="visitor-title">{t.sharedSetlist.visitor.heading}</h2>
      <p className="text-muted-foreground">{t.sharedSetlist.visitor.hint}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={visitor.onCreateAccount}>{t.auth.createAccount}</Button>
        <Button variant="outline" onClick={visitor.onSignIn}>
          {t.about.haveAccount}
        </Button>
      </div>
    </section>
  );
}

/** Copiar para um evento novo ou guardar numa playlist; a cópia segue separada. */
function UseShared({ shared }: { shared: SharedSetlistDto }) {
  const t = useMessages();
  const saving = useSaveSharedAsPlaylist();
  const [saved, setSaved] = useState<{ id: string; name: string } | null>(null);
  return (
    <section className="grid gap-3" aria-labelledby="use-shared-title">
      <h2 id="use-shared-title">{t.sharedSetlist.useHeading}</h2>
      <p className="text-muted-foreground">{t.sharedSetlist.useHint}</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink variant="outline" href={`/events/new?shared=${shared.code}`}>
          <CalendarPlus aria-hidden />
          {t.sharedSetlist.newEvent}
        </ButtonLink>
        <Button
          variant="outline"
          disabled={saving.pending}
          onClick={() => void saving.save(shared).then(setSaved)}
        >
          <ListMusic aria-hidden />
          {saving.pending ? t.sharedSetlist.savingPlaylist : t.sharedSetlist.saveAsPlaylist}
        </Button>
      </div>
      {saving.failure !== null && <ErrorState error={saving.failure} />}
      {saved && (
        <p role="status" className="flex flex-wrap items-center gap-x-3">
          {t.sharedSetlist.savedPlaylist(saved.name)}
          <ButtonLink variant="link" size="sm" href={`/playlists/${saved.id}`}>
            {t.sharedSetlist.openPlaylist}
          </ButtonLink>
        </p>
      )}
    </section>
  );
}
