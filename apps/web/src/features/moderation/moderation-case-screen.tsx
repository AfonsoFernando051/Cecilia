'use client';

import {
  describeSongTags,
  useModerationActions,
  useModerationCase,
  useMessages,
  useNoteName,
} from '@missa/app-core';
import type { ModerationCase } from '@missa/api-client';
import { parseChordPro } from '@missa/chords';
import { artistCredit, type SongTagging, type SongVersion } from '@missa/domain';
import { useId, useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { SheetProblems } from '../../components/sheet-problems';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { ModeratorOnly } from './moderator-only';
import { TakeDownDialog } from './take-down-dialog';
import { ListenLinks } from '../../components/listen-links';
import { SongLinksEditor } from './song-links-editor';
import { SongTagsEditor } from './song-tags-editor';
import { SongVersionOfEditor } from './song-version-of-editor';

export function ModerationCaseScreen({ songId }: { songId: string }) {
  return (
    <ModeratorOnly>
      <CaseLoader songId={songId} />
    </ModeratorOnly>
  );
}

function CaseLoader({ songId }: { songId: string }) {
  const t = useMessages();
  const found = useModerationCase(songId);
  if (found.isPending) return <LoadingState label={t.moderation.loadingCase} />;
  if (found.isError) {
    return <ErrorState error={found.error} onRetry={() => void found.refetch()} />;
  }
  return <CaseDetails songId={songId} found={found.data} />;
}

function CaseDetails({ songId, found }: { songId: string; found: ModerationCase }) {
  const t = useMessages();
  const { song, authorName, ownSubmission, published, pending, reports } = found;
  // Fica no topo porque as seções somem quando não há mais o que decidir.
  const [done, setDone] = useState<string | null>(null);
  const tags = describeSongTags(song.tags, t);

  return (
    <article className="grid gap-8">
      <PageHeader
        eyebrow={song.artist}
        title={song.title}
        description={
          <p className="flex flex-wrap items-center gap-2">
            <span className="badge">{t.songStatuses[song.status]}</span>
            {authorName && <span>{t.moderation.sentBy(authorName)}</span>}
          </p>
        }
        actions={
          <ButtonLink variant="outline" href="/moderation">
            {t.moderation.backToQueue}
          </ButtonLink>
        }
      />
      {done && <StatusMessage>{done}</StatusMessage>}
      <div className="grid gap-6 lg:grid-cols-2">
        {published && <Sheet title={t.moderation.publishedVersion} version={published} />}
        {pending && <Sheet title={t.moderation.underReview} version={pending} />}
      </div>
      <div className="grid gap-1">
        <p>{tags.moments}</p>
        <p>{tags.seasons}</p>
        <p>{tags.themes}</p>
        {tags.genres && <p>{tags.genres}</p>}
      </div>
      {song.status !== 'removed' && (
        <SongTagsEditor key={`tags-${song.id}`} songId={songId} tags={song.tags} />
      )}
      {song.status !== 'removed' && (
        <SongVersionOfEditor key={`version-of-${song.id}`} song={song} />
      )}
      <ListenLinks links={song.links} />
      {song.status !== 'removed' && (
        <SongLinksEditor key={song.id} songId={songId} links={song.links} />
      )}
      {pending && (
        <Review
          songId={songId}
          versionId={pending.id}
          ownSubmission={ownSubmission}
          onDone={setDone}
        />
      )}
      {reports.length > 0 && (
        <section className="grid gap-3" aria-labelledby="open-reports">
          <h2 id="open-reports">{t.moderation.reports}</h2>
          <ul className="panel divided px-4">
            {reports.map(({ report, reporterName }) => (
              <li key={report.id} className="grid gap-0.5 py-3">
                <span>{report.reason}</span>
                <span className="text-sm text-muted-foreground">
                  {t.moderation.by(reporterName)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {song.status === 'published' && (
        <Removal songId={songId} hasReports={reports.length > 0} onDone={setDone} />
      )}
    </article>
  );
}

function Sheet({ title, version }: { title: string; version: SongVersion }) {
  const t = useMessages();
  const nameOf = useNoteName();
  return (
    <section className="grid content-start gap-2">
      <h2>{title}</h2>
      <p className="text-sm text-muted-foreground">
        {t.moderation.versionAndKey(version.revision, version.originalKey)}
      </p>
      {version.melody && (
        <p className="text-sm">
          {t.melody.range(nameOf(version.melody.lowest), nameOf(version.melody.highest))}
        </p>
      )}
      <SheetProblems diagnostics={parseChordPro(version.chordPro).diagnostics} />
      <div className="panel p-4">
        <TransposedChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={version.originalKey}
        />
      </div>
      {version.proposedArtists && (
        <>
          <h3>{t.moderation.proposedArtists}</h3>
          <p>{artistCredit(version.proposedArtists)}</p>
        </>
      )}
      {version.proposedTags && <ProposedTags tags={version.proposedTags} />}
      {version.proposedLinks && (
        <div className="grid justify-items-start gap-1">
          <h3>{t.moderation.proposedLinks}</h3>
          <p className="text-sm text-muted-foreground">{t.moderation.proposedLinksHint}</p>
          <ListenLinks links={version.proposedLinks} />
        </div>
      )}
    </section>
  );
}

/** As marcações que a versão propõe, à parte das que a música tem (BR21). */
function ProposedTags({ tags }: { tags: SongTagging }) {
  const t = useMessages();
  const headingId = useId();
  const described = describeSongTags(tags, t);
  return (
    <section className="grid gap-1" aria-labelledby={headingId}>
      <h3 id={headingId}>{t.moderation.proposedTags}</h3>
      <p className="text-sm text-muted-foreground">{t.moderation.proposedTagsHint}</p>
      <p>{described.moments}</p>
      <p>{described.seasons}</p>
      <p>{described.themes}</p>
      {described.genres && <p>{described.genres}</p>}
    </section>
  );
}

interface DecisionProps {
  readonly songId: string;
  readonly onDone: (message: string) => void;
}

interface ReviewProps extends DecisionProps {
  readonly versionId: string;
  /** Quem consulta enviou a cifra: só um aviso; a decisão vale como em qualquer outra. */
  readonly ownSubmission: boolean;
}

function Review({ songId, versionId, ownSubmission, onDone }: ReviewProps) {
  const t = useMessages();
  const actions = useModerationActions(songId);
  const [reason, setReason] = useState('');
  const approve = async () => {
    if (await actions.approve(versionId)) onDone(t.moderation.approved);
  };
  const reject = async () => {
    if (await actions.reject(versionId, reason)) onDone(t.moderation.rejected);
  };

  return (
    <section className="grid max-w-xl gap-6" aria-labelledby="decision-title">
      <h2 id="decision-title">{t.moderation.decision}</h2>
      {ownSubmission && <p className="notice">{t.moderation.ownSubmission}</p>}
      <div className="grid gap-3">
        <Button
          className="justify-self-start"
          disabled={actions.pending}
          onClick={() => void approve()}
        >
          {t.moderation.approve}
        </Button>
      </div>
      <div className="grid gap-3 border-t pt-4">
        <TextField
          label={t.moderation.rejectionReason}
          hint={t.moderation.rejectionHint}
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value)}
          error={actions.errors.reason}
        />
        <Button
          variant="outline"
          className="justify-self-start"
          disabled={actions.pending}
          onClick={() => void reject()}
        >
          {t.moderation.reject}
        </Button>
      </div>
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </section>
  );
}

function Removal({ songId, hasReports, onDone }: DecisionProps & { hasReports: boolean }) {
  const t = useMessages();
  const actions = useModerationActions(songId);
  const [reason, setReason] = useState('');

  const dismiss = async () => {
    if (await actions.dismissReports(reason)) {
      setReason('');
      onDone(t.moderation.dismissed);
    }
  };
  const takeDown = async () => {
    if (await actions.takeDown(reason)) onDone(t.moderation.takenDown);
  };

  return (
    <section className="grid max-w-xl gap-3" aria-labelledby="removal-title">
      <h2 id="removal-title">{hasReports ? t.moderation.resolveReports : t.moderation.removal}</h2>
      <TextField
        label={t.moderation.justification}
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        error={actions.errors.reason}
      />
      <div className="flex flex-wrap gap-2">
        {hasReports && (
          <Button variant="outline" disabled={actions.pending} onClick={() => void dismiss()}>
            {t.moderation.dismiss}{' '}
          </Button>
        )}
        <TakeDownDialog onConfirm={() => void takeDown()} />
      </div>
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </section>
  );
}
