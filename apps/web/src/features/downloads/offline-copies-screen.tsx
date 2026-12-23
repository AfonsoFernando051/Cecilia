'use client';

import { formatInstant, useClock, useDownloads, useMessages } from '@missa/app-core';
import { isValidAt, type InstalledRevision } from '@missa/sync';
import { PageHeader } from '../../components/page-header';
import { EmptyState, LoadingState } from '../../components/states';
import { ButtonLink, buttonVariants } from '../../components/ui/button';
import { metronomePath } from '../metronome/metronome-path';
import { tunerPath } from '../tuner/back-path';
import { offlineVocalPath } from '../warmup/vocal-link';
import { tunerEnabled } from '../tuner/tuner-enabled';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface OfflineCopy {
  readonly eventId: string;
  readonly copy: InstalledRevision;
}

function CopyRow({ eventId, copy, now }: OfflineCopy & { readonly now: Date }) {
  const t = useMessages();
  const valid = isValidAt(copy.validUntil, now);
  const playlist = copy.kind === 'playlist';
  return (
    <li className="grid justify-items-start gap-2 py-4">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        {copy.eventTitle}
        {playlist && <span className="badge">{t.playlists.musician.playlistTag}</span>}
      </p>
      <p className="text-sm text-muted-foreground">
        {t.musician.revision(copy.revision)} ·{' '}
        {valid
          ? t.downloads.validUntil(formatInstant(copy.validUntil, LOCAL_TIMEZONE, t))
          : t.downloads.expiredOn(formatInstant(copy.validUntil, LOCAL_TIMEZONE, t))}
      </p>
      {valid ? (
        <a
          className={buttonVariants()}
          href={`/offline?${playlist ? 'playlist' : 'event'}=${encodeURIComponent(eventId)}`}
        >
          {t.events.openMusician}
        </a>
      ) : (
        <p className="text-sm text-muted-foreground">{t.downloads.connectToRenew}</p>
      )}
    </li>
  );
}

/**
 * Entrada para as cópias do aparelho que não depende da API: o shell do app precisa dos
 * ministérios do servidor, e sem rede eles não chegam. Lê só o que ficou no aparelho (ADR-016).
 */
export function OfflineCopiesScreen() {
  const t = useMessages();
  const { states, ready } = useDownloads();
  const clock = useClock();

  const copies = Object.entries(states)
    .flatMap(([eventId, state]): OfflineCopy[] =>
      state.status === 'not_downloaded' || state.current === null
        ? []
        : [{ eventId, copy: state.current }],
    )
    .sort((a, b) => a.copy.eventTitle.localeCompare(b.copy.eventTitle, t.locale));

  return (
    <main id="content" className="frame py-10">
      <PageHeader
        title={t.downloads.deviceCopies}
        description={t.downloads.deviceCopiesDescription}
        actions={
          // Documento inteiro, não navegação do Next: sem rede, quem responde é o service worker.
          <>
            <a href={offlineVocalPath()} className={buttonVariants({ variant: 'outline' })}>
              {t.warmup.title}
            </a>
            <a href={metronomePath('/offline')} className={buttonVariants({ variant: 'outline' })}>
              {t.metronome.open}
            </a>
            {tunerEnabled() && (
              <a href={tunerPath('/offline')} className={buttonVariants({ variant: 'outline' })}>
                {t.tuner.open}
              </a>
            )}
          </>
        }
      />
      {!ready && <LoadingState />}
      {ready && copies.length === 0 && (
        <EmptyState
          title={t.downloads.noCopiesTitle}
          message={t.downloads.noCopiesMessage}
          action={<ButtonLink href="/">{t.common.tryAgain}</ButtonLink>}
        />
      )}
      {ready && copies.length > 0 && (
        <ul aria-label={t.downloads.copiesList} className="panel divided px-4">
          {copies.map((entry) => (
            <CopyRow key={entry.eventId} {...entry} now={clock()} />
          ))}
        </ul>
      )}
    </main>
  );
}
