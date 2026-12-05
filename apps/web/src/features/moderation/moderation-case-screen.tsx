'use client';

import { useModerationActions, useModerationCase } from '@missa/app-core';
import type { ModerationCase } from '@missa/api-client';
import { songStatusLabels, type SongVersion } from '@missa/domain';
import { useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { TextAreaField, TextField } from '../../components/ui/field';
import { ModeratorOnly } from './moderator-only';
import { TakeDownDialog } from './take-down-dialog';

export function ModerationCaseScreen({ songId }: { songId: string }) {
  return (
    <ModeratorOnly>
      <CaseLoader songId={songId} />
    </ModeratorOnly>
  );
}

function CaseLoader({ songId }: { songId: string }) {
  const found = useModerationCase(songId);
  if (found.isPending) return <LoadingState label="Carregando o caso" />;
  if (found.isError) {
    return <ErrorState error={found.error} onRetry={() => void found.refetch()} />;
  }
  return <CaseDetails songId={songId} found={found.data} />;
}

function CaseDetails({ songId, found }: { songId: string; found: ModerationCase }) {
  const { song, authorName, published, pending, reports } = found;
  // Fica no topo porque as seções somem quando não há mais o que decidir.
  const [done, setDone] = useState<string | null>(null);

  return (
    <article className="grid gap-8">
      <PageHeader
        eyebrow={song.artist}
        title={song.title}
        description={
          <p className="flex flex-wrap items-center gap-2">
            <span className="badge">{songStatusLabels[song.status]}</span>
            {authorName && <span>Enviada por {authorName}</span>}
          </p>
        }
        actions={
          <ButtonLink variant="outline" href="/moderation">
            Voltar à fila
          </ButtonLink>
        }
      />
      {done && <StatusMessage>{done}</StatusMessage>}
      <div className="grid gap-6 lg:grid-cols-2">
        {published && <Sheet title="Versão publicada" version={published} />}
        {pending && <Sheet title="Em análise" version={pending} />}
      </div>
      {pending && <Review songId={songId} versionId={pending.id} onDone={setDone} />}
      {reports.length > 0 && (
        <section className="grid gap-3" aria-labelledby="open-reports">
          <h2 id="open-reports">Denúncias</h2>
          <ul className="panel divided px-4">
            {reports.map(({ report, reporterName }) => (
              <li key={report.id} className="grid gap-0.5 py-3">
                <span>{report.reason}</span>
                <span className="text-sm text-muted-foreground">Por {reporterName}</span>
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
  return (
    <section className="grid content-start gap-2">
      <h2>{title}</h2>
      <p className="text-sm text-muted-foreground">
        Versão {version.revision} · tom {version.originalKey}
      </p>
      <div className="panel p-4">
        <TransposedChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={version.originalKey}
        />
      </div>
    </section>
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
    <section className="grid max-w-xl gap-6" aria-labelledby="decision-title">
      <h2 id="decision-title">Decisão</h2>
      <div className="grid gap-3">
        <TextAreaField
          label="Evidência da autorização"
          hint="Onde está registrada a autorização. Visível só para moderadores."
          rows={3}
          value={evidence}
          onChange={(e) => setEvidence(e.currentTarget.value)}
          error={actions.errors.evidence}
        />
        <label className="flex min-h-11 items-start gap-3 font-normal">
          <input
            type="checkbox"
            checked={coversUse}
            onChange={(e) => setCoversUse(e.currentTarget.checked)}
          />
          A autorização cobre exibição, distribuição e uso offline.
        </label>
        {actions.errors.coversUse && <p className="field-error">{actions.errors.coversUse}</p>}
        <Button
          className="justify-self-start"
          disabled={actions.pending}
          onClick={() => void approve()}
        >
          Aprovar e publicar
        </Button>
      </div>
      <div className="grid gap-3 border-t pt-4">
        <TextField
          label="Motivo da recusa"
          hint="O autor lê este texto."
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
          Recusar
        </Button>
      </div>
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </section>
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
    <section className="grid max-w-xl gap-3" aria-labelledby="removal-title">
      <h2 id="removal-title">{hasReports ? 'Resolver denúncias' : 'Retirada'}</h2>
      <TextField
        label="Justificativa"
        value={reason}
        onChange={(e) => setReason(e.currentTarget.value)}
        error={actions.errors.reason}
      />
      <div className="flex flex-wrap gap-2">
        {hasReports && (
          <Button variant="outline" disabled={actions.pending} onClick={() => void dismiss()}>
            Arquivar denúncias
          </Button>
        )}
        <TakeDownDialog onConfirm={() => void takeDown()} />
      </div>
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </section>
  );
}
