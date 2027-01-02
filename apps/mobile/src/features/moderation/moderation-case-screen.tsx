import type { ModerationCase } from '@missa/api-client';
import {
  describeDiagnostic,
  describeSongTags,
  useModerationActions,
  useModerationCase,
  useMessages,
  useNoteName,
} from '@missa/app-core';
import { parseChordPro } from '@missa/chords';
import { artistCredit, type SongTagging, type SongVersion } from '@missa/domain';
import { useState } from 'react';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { ModeratorOnly } from './moderator-only';
import { ListenLinks } from '../../ui/listen-links';
import { SongLinksEditor } from './song-links-editor';
import { SongTagsEditor } from './song-tags-editor';
import { SongVersionOfEditor } from './song-version-of-editor';

export function ModerationCaseScreen({ songId }: { songId: string }) {
  const t = useMessages();
  return (
    <Screen title={t.moderation.review} back>
      <ModeratorOnly>
        <CaseLoader songId={songId} />
      </ModeratorOnly>
    </Screen>
  );
}

function CaseLoader({ songId }: { songId: string }) {
  const t = useMessages();
  const found = useModerationCase(songId);
  if (found.data) return <CaseDetails songId={songId} found={found.data} />;
  return found.isError ? (
    <ErrorState error={found.error} onRetry={() => void found.refetch()} />
  ) : (
    <LoadingState label={t.moderation.loadingCase} />
  );
}

function CaseDetails({ songId, found }: { songId: string; found: ModerationCase }) {
  const t = useMessages();
  const { song, authorName, ownSubmission, published, pending, reports } = found;
  // Fica no topo porque as seções somem quando não há mais o que decidir.
  const [done, setDone] = useState<string | null>(null);
  const tags = describeSongTags(song.tags, t);

  return (
    <>
      <Heading>{song.title}</Heading>
      <Muted>{song.artist}</Muted>
      <Badge label={t.songStatuses[song.status]} />
      {authorName && <Muted>{t.moderation.sentBy(authorName)}</Muted>}
      {done && <StatusMessage>{done}</StatusMessage>}
      {published && <Sheet title={t.moderation.publishedVersion} version={published} />}
      {pending && <Sheet title={t.moderation.underReview} version={pending} />}
      <Body>{tags.moments}</Body>
      <Body>{tags.seasons}</Body>
      <Body>{tags.themes}</Body>
      {tags.genres && <Body>{tags.genres}</Body>}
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
        <>
          <Heading>{t.moderation.reports}</Heading>
          {reports.map(({ report, reporterName }) => (
            <Panel key={report.id}>
              <Body>{report.reason}</Body>
              <Muted>{t.moderation.by(reporterName)}</Muted>
            </Panel>
          ))}
        </>
      )}
      {song.status === 'published' && (
        <Removal songId={songId} hasReports={reports.length > 0} onDone={setDone} />
      )}
    </>
  );
}

function Sheet({ title, version }: { title: string; version: SongVersion }) {
  const t = useMessages();
  const nameOf = useNoteName();
  return (
    <>
      <Heading>{title}</Heading>
      <Muted>{t.moderation.versionAndKey(version.revision, version.originalKey)}</Muted>
      {version.melody && (
        <Muted>
          {t.melody.range(nameOf(version.melody.lowest), nameOf(version.melody.highest))}
        </Muted>
      )}
      {parseChordPro(version.chordPro).diagnostics.map((diagnostic, index) => (
        <Muted key={index}>{describeDiagnostic(diagnostic, t)}</Muted>
      ))}
      <Panel>
        <ChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={version.originalKey}
        />
      </Panel>
      {version.proposedArtists && (
        <>
          <Heading>{t.moderation.proposedArtists}</Heading>
          <Body>{artistCredit(version.proposedArtists)}</Body>
        </>
      )}
      {version.proposedTags && <ProposedTags tags={version.proposedTags} />}
      {version.proposedLinks && (
        <>
          <Heading>{t.moderation.proposedLinks}</Heading>
          <Muted>{t.moderation.proposedLinksHint}</Muted>
          <ListenLinks links={version.proposedLinks} />
        </>
      )}
    </>
  );
}

/** As marcações que a versão propõe, à parte das que a música tem (BR21). */
function ProposedTags({ tags }: { tags: SongTagging }) {
  const t = useMessages();
  const described = describeSongTags(tags, t);
  return (
    <>
      <Heading>{t.moderation.proposedTags}</Heading>
      <Muted>{t.moderation.proposedTagsHint}</Muted>
      <Body>{described.moments}</Body>
      <Body>{described.seasons}</Body>
      <Body>{described.themes}</Body>
      {described.genres && <Body>{described.genres}</Body>}
    </>
  );
}

interface DecisionProps {
  readonly songId: string;
  readonly onDone: (message: string) => void;
}

interface ReviewProps extends DecisionProps {
  readonly versionId: string;
  /** Quem consulta enviou a cifra: só um aviso; a decisão vale como em qualquer outra (BR22). */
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
    <>
      <Heading>{t.moderation.decision}</Heading>
      {ownSubmission && <Body>{t.moderation.ownSubmission}</Body>}
      <>
        <Button
          label={t.moderation.approve}
          disabled={actions.pending}
          onPress={() => void approve()}
        />
      </>
      <TextField
        label={t.moderation.rejectionReason}
        hint={t.moderation.rejectionHint}
        value={reason}
        onChangeText={setReason}
        error={actions.errors.reason}
      />
      <Button
        label={t.moderation.reject}
        variant="outline"
        disabled={actions.pending}
        onPress={() => void reject()}
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </>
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
    <>
      <Heading>{hasReports ? t.moderation.resolveReports : t.moderation.removal}</Heading>
      <TextField
        label={t.moderation.justification}
        value={reason}
        onChangeText={setReason}
        error={actions.errors.reason}
      />
      {hasReports && (
        <Button
          label={t.moderation.dismiss}
          variant="outline"
          disabled={actions.pending}
          onPress={() => void dismiss()}
        />
      )}
      <ConfirmButton
        label={t.moderation.takeDown}
        variant="destructive"
        title={t.moderation.takeDown}
        message={t.moderation.takeDownEffect}
        confirmLabel={t.moderation.confirmTakeDown}
        confirmVariant="destructive"
        onConfirm={() => void takeDown()}
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </>
  );
}
