import type { ModerationCase } from '@missa/api-client';
import { useModerationActions, useModerationCase } from '@missa/app-core';
import { songStatusLabels, type SongVersion } from '@missa/domain';
import { useState } from 'react';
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

export function ModerationCaseScreen({ songId }: { songId: string }) {
  return (
    <Screen title="Análise" back>
      <ModeratorOnly>
        <CaseLoader songId={songId} />
      </ModeratorOnly>
    </Screen>
  );
}

function CaseLoader({ songId }: { songId: string }) {
  const found = useModerationCase(songId);
  if (found.data) return <CaseDetails songId={songId} found={found.data} />;
  return found.isError ? (
    <ErrorState error={found.error} onRetry={() => void found.refetch()} />
  ) : (
    <LoadingState label="Carregando o caso" />
  );
}

function CaseDetails({ songId, found }: { songId: string; found: ModerationCase }) {
  const { song, authorName, published, pending, reports } = found;
  // Fica no topo porque as seções somem quando não há mais o que decidir.
  const [done, setDone] = useState<string | null>(null);

  return (
    <>
      <Heading>{song.title}</Heading>
      <Muted>{song.artist}</Muted>
      <Badge label={songStatusLabels[song.status]} />
      {authorName && <Muted>Enviada por {authorName}</Muted>}
      {done && <StatusMessage>{done}</StatusMessage>}
      {published && <Sheet title="Versão publicada" version={published} />}
      {pending && <Sheet title="Em análise" version={pending} />}
      {pending && <Review songId={songId} versionId={pending.id} onDone={setDone} />}
      {reports.length > 0 && (
        <>
          <Heading>Denúncias</Heading>
          {reports.map(({ report, reporterName }) => (
            <Panel key={report.id}>
              <Body>{report.reason}</Body>
              <Muted>Por {reporterName}</Muted>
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
  return (
    <>
      <Heading>{title}</Heading>
      <Muted>
        Versão {version.revision} · tom {version.originalKey}
      </Muted>
      <Panel>
        <ChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={version.originalKey}
        />
      </Panel>
    </>
  );
}

interface DecisionProps {
  readonly songId: string;
  readonly onDone: (message: string) => void;
}

function Review({ songId, versionId, onDone }: DecisionProps & { versionId: string }) {
  const actions = useModerationActions(songId);
  const [evidence, setEvidence] = useState('');
  const [coversUse, setCoversUse] = useState(false);
  const [reason, setReason] = useState('');

  const approve = async () => {
    if (await actions.approve(versionId, { evidence, coversUse })) {
      onDone('Cifra aprovada e publicada.');
    }
  };
  const reject = async () => {
    if (await actions.reject(versionId, reason)) onDone('Cifra recusada.');
  };

  return (
    <>
      <Heading>Decisão</Heading>
      <TextField
        label="Evidência da autorização"
        hint="Onde está registrada a autorização. Visível só para moderadores."
        value={evidence}
        onChangeText={setEvidence}
        error={actions.errors.evidence}
      />
      <SwitchRow
        label="A autorização cobre exibição, distribuição e uso offline."
        accessibilityLabel="A autorização cobre exibição, distribuição e uso offline"
        value={coversUse}
        onChange={setCoversUse}
      />
      {actions.errors.coversUse && <Muted>{actions.errors.coversUse}</Muted>}
      <Button
        label="Aprovar e publicar"
        disabled={actions.pending}
        onPress={() => void approve()}
      />
      <TextField
        label="Motivo da recusa"
        hint="O autor lê este texto."
        value={reason}
        onChangeText={setReason}
        error={actions.errors.reason}
      />
      <Button
        label="Recusar"
        variant="outline"
        disabled={actions.pending}
        onPress={() => void reject()}
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </>
  );
}

function Removal({ songId, hasReports, onDone }: DecisionProps & { hasReports: boolean }) {
  const actions = useModerationActions(songId);
  const [reason, setReason] = useState('');

  const dismiss = async () => {
    if (await actions.dismissReports(reason)) {
      setReason('');
      onDone('Denúncias arquivadas.');
    }
  };
  const takeDown = async () => {
    if (await actions.takeDown(reason)) onDone('Música retirada do catálogo.');
  };

  return (
    <>
      <Heading>{hasReports ? 'Resolver denúncias' : 'Retirada'}</Heading>
      <TextField
        label="Justificativa"
        value={reason}
        onChangeText={setReason}
        error={actions.errors.reason}
      />
      {hasReports && (
        <Button
          label="Arquivar denúncias"
          variant="outline"
          disabled={actions.pending}
          onPress={() => void dismiss()}
        />
      )}
      <ConfirmButton
        label="Retirar do catálogo"
        variant="destructive"
        title="Retirar do catálogo"
        message="A música some das buscas e não pode mais ser baixada."
        confirmLabel="Confirmar retirada"
        confirmVariant="destructive"
        onConfirm={() => void takeDown()}
      />
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </>
  );
}
