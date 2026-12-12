import type { ModerationCase, RecordedRights } from '@missa/api-client';
import {
  describeRights,
  describeSongTags,
  useModerationActions,
  useModerationCase,
  type ApprovalFields,
  useMessages,
} from '@missa/app-core';
import { type SongVersion } from '@missa/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { SwitchRow } from '../../ui/switch-row';
import { Body, Heading, Muted } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { ModeratorOnly } from './moderator-only';
import { ListenLinks } from '../../ui/listen-links';
import { SongLinksEditor } from './song-links-editor';
import { SongTagsEditor } from './song-tags-editor';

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
  const { song, authorName, ownSubmission, published, pending, reports, rights } = found;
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
      {song.status !== 'removed' && (
        <SongTagsEditor key={`tags-${song.id}`} songId={songId} tags={song.tags} />
      )}
      <ListenLinks links={song.links} />
      {song.status !== 'removed' && (
        <SongLinksEditor key={song.id} songId={songId} links={song.links} />
      )}
      {rights && <RecordedAuthorization rights={rights} />}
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

/** A autorização da versão em uso, para a moderação conferir (BR05, DEM-004). */
function RecordedAuthorization({ rights }: { rights: RecordedRights }) {
  const t = useMessages();
  const described = describeRights(rights, t);
  const rows = [
    [t.moderation.fields.grantor, described.grantor],
    [t.moderation.fields.evidence, described.evidence],
    [t.moderation.fields.attribution, described.attribution],
    [t.moderation.fields.territory, described.territory],
    [t.moderation.fields.term, described.term],
  ] as const;
  return (
    <>
      <Heading>{t.moderation.recorded}</Heading>
      <Panel>
        {rows.map(([label, value]) => (
          <View key={label}>
            <Muted>{label}</Muted>
            <Body>{value}</Body>
          </View>
        ))}
        <Muted>{t.moderation.grantedUses}</Muted>
        {described.uses.map((use) => (
          <Body key={use}>{use}</Body>
        ))}
      </Panel>
    </>
  );
}

function Sheet({ title, version }: { title: string; version: SongVersion }) {
  const t = useMessages();
  return (
    <>
      <Heading>{title}</Heading>
      <Muted>{t.moderation.versionAndKey(version.revision, version.originalKey)}</Muted>
      <Panel>
        <ChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={version.originalKey}
        />
      </Panel>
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

interface DecisionProps {
  readonly songId: string;
  readonly onDone: (message: string) => void;
}

const BLANK: ApprovalFields = {
  grantor: '',
  evidence: '',
  attribution: '',
  territory: '',
  expiresOn: '',
  noTerm: false,
  uses: { display: false, transposition: false, offline: false, pdfExport: false },
};

interface ReviewProps extends DecisionProps {
  readonly versionId: string;
  /** Quem enviou não aprova: no lugar da autorização, explica (BR22). */
  readonly ownSubmission: boolean;
}

function Review({ songId, versionId, ownSubmission, onDone }: ReviewProps) {
  const t = useMessages();
  const actions = useModerationActions(songId);
  const [form, setForm] = useState(BLANK);
  const [reason, setReason] = useState('');
  const { errors } = actions;
  const text =
    (field: 'grantor' | 'evidence' | 'attribution' | 'territory' | 'expiresOn') =>
    (value: string) =>
      setForm((current) => ({ ...current, [field]: value }));
  const allow = (use: keyof ApprovalFields['uses']) => (checked: boolean) =>
    setForm((current) => ({ ...current, uses: { ...current.uses, [use]: checked } }));

  const approve = async () => {
    if (await actions.approve(versionId, form)) onDone(t.moderation.approved);
  };
  const reject = async () => {
    if (await actions.reject(versionId, reason)) onDone(t.moderation.rejected);
  };

  return (
    <>
      <Heading>{t.moderation.decision}</Heading>
      {ownSubmission && <Body>{t.moderation.ownSubmission}</Body>}
      <>
        <TextField
          label={t.moderation.fields.grantor}
          hint={t.moderation.grantorHint}
          value={form.grantor}
          onChangeText={text('grantor')}
          error={errors.grantor}
        />
        <TextField
          label={t.moderation.evidenceOfAuthorization}
          hint={t.moderation.evidenceHint}
          value={form.evidence}
          onChangeText={text('evidence')}
          error={errors.evidence}
        />
        <TextField
          label={t.moderation.fields.attribution}
          hint={t.moderation.attributionHint}
          value={form.attribution}
          onChangeText={text('attribution')}
          error={errors.attribution}
        />
        <TextField
          label={t.moderation.fields.territory}
          hint={t.moderation.territoryHint}
          value={form.territory}
          onChangeText={text('territory')}
          autoCapitalize="characters"
          error={errors.territory}
        />
        <TextField
          label={t.moderation.validUntilTyped}
          value={form.noTerm ? '' : form.expiresOn}
          onChangeText={text('expiresOn')}
          editable={!form.noTerm}
          keyboardType="numbers-and-punctuation"
          error={errors.expiresOn}
        />
        <SwitchRow
          label={t.moderation.rights.noTerm}
          value={form.noTerm}
          onChange={(noTerm) => setForm((current) => ({ ...current, noTerm }))}
        />
        <Heading>{t.moderation.grantedUses}</Heading>
        <SwitchRow
          label={t.moderation.grantSentence(t.moderation.grants.display)}
          accessibilityLabel={t.moderation.grants.display}
          value={form.uses.display}
          onChange={allow('display')}
        />
        {errors.display && <Muted>{errors.display}</Muted>}
        <SwitchRow
          label={t.moderation.grantSentence(t.moderation.grants.transposition)}
          accessibilityLabel={t.moderation.grants.transposition}
          value={form.uses.transposition}
          onChange={allow('transposition')}
        />
        <SwitchRow
          label={t.moderation.grantSentence(t.moderation.grants.offline)}
          accessibilityLabel={t.moderation.grants.offline}
          value={form.uses.offline}
          onChange={allow('offline')}
        />
        <SwitchRow
          label={t.moderation.grantSentence(t.moderation.grants.pdfExport)}
          accessibilityLabel={t.moderation.grants.pdfExport}
          value={form.uses.pdfExport}
          onChange={allow('pdfExport')}
        />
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
