'use client';

import {
  describeRights,
  useModerationActions,
  useModerationCase,
  type ApprovalFields,
  useMessages,
} from '@missa/app-core';
import type { ModerationCase, RecordedRights } from '@missa/api-client';
import { type SongVersion } from '@missa/domain';
import { useState } from 'react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { TextAreaField, TextField } from '../../components/ui/field';
import { ModeratorOnly } from './moderator-only';
import { TakeDownDialog } from './take-down-dialog';
import { ListenLinks } from '../../components/listen-links';
import { SongLinksEditor } from './song-links-editor';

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
  const t = useMessages();
  const { song, authorName, published, pending, reports, rights } = found;
  // Fica no topo porque as seções somem quando não há mais o que decidir.
  const [done, setDone] = useState<string | null>(null);

  return (
    <article className="grid gap-8">
      <PageHeader
        eyebrow={song.artist}
        title={song.title}
        description={
          <p className="flex flex-wrap items-center gap-2">
            <span className="badge">{t.songStatuses[song.status]}</span>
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
      <ListenLinks links={song.links} />
      {song.status !== 'removed' && (
        <SongLinksEditor key={song.id} songId={songId} links={song.links} />
      )}
      {rights && <RecordedAuthorization rights={rights} />}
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

/** A autorização da versão em uso, para a moderação conferir (BR05, DEM-004). */
function RecordedAuthorization({ rights }: { rights: RecordedRights }) {
  const t = useMessages();
  const described = describeRights(rights, t);
  const rows = [
    ['Quem autorizou', described.grantor],
    ['Evidência', described.evidence],
    ['Atribuição exigida', described.attribution],
    ['Território', described.territory],
    ['Validade', described.term],
  ] as const;
  return (
    <section className="grid max-w-xl gap-2" aria-labelledby="rights-title">
      <h2 id="rights-title">Autorização registrada</h2>
      <dl className="panel grid gap-2 p-4">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-0.5">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div className="grid gap-0.5">
          <dt className="text-sm text-muted-foreground">Usos concedidos</dt>
          <dd>
            <ul>
              {described.uses.map((use) => (
                <li key={use}>{use}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
    </section>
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

const BLANK: ApprovalFields = {
  grantor: '',
  evidence: '',
  attribution: '',
  territory: '',
  expiresOn: '',
  noTerm: false,
  uses: { display: false, transposition: false, offline: false, pdfExport: false },
};

function UseCheckbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-start gap-3 font-normal">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      {label}
    </label>
  );
}

function Review({ songId, versionId, onDone }: DecisionProps & { versionId: string }) {
  const actions = useModerationActions(songId);
  const [form, setForm] = useState(BLANK);
  const [reason, setReason] = useState('');
  const { errors } = actions;
  const text =
    (field: 'grantor' | 'evidence' | 'attribution' | 'territory' | 'expiresOn') =>
    (event: { currentTarget: { value: string } }) => {
      const { value } = event.currentTarget;
      setForm((current) => ({ ...current, [field]: value }));
    };
  const allow = (use: keyof ApprovalFields['uses']) => (checked: boolean) =>
    setForm((current) => ({ ...current, uses: { ...current.uses, [use]: checked } }));

  const approve = async () => {
    if (await actions.approve(versionId, form)) onDone('Cifra aprovada e publicada.');
  };
  const reject = async () => {
    if (await actions.reject(versionId, reason)) onDone('Cifra recusada.');
  };

  return (
    <section className="grid max-w-xl gap-6" aria-labelledby="decision-title">
      <h2 id="decision-title">Decisão</h2>
      <div className="grid gap-3">
        <TextField
          label="Quem autorizou"
          hint='Nome e condição, como "autor da obra".'
          value={form.grantor}
          onChange={text('grantor')}
          error={errors.grantor}
        />
        <TextAreaField
          label="Evidência da autorização"
          hint="Onde está registrada a autorização. Visível só para moderadores."
          rows={3}
          value={form.evidence}
          onChange={text('evidence')}
          error={errors.evidence}
        />
        <TextField
          label="Atribuição exigida"
          hint="Texto que o titular exige ao exibir a obra."
          value={form.attribution}
          onChange={text('attribution')}
          error={errors.attribution}
        />
        <TextField
          label="Território"
          hint='Códigos de país separados por vírgula, como BR, ou "mundo".'
          value={form.territory}
          onChange={text('territory')}
          error={errors.territory}
        />
        <div className="grid gap-1">
          <TextField
            label="Válida até"
            type="date"
            value={form.noTerm ? '' : form.expiresOn}
            disabled={form.noTerm}
            onChange={text('expiresOn')}
            error={errors.expiresOn}
          />
          <UseCheckbox
            label="Sem prazo definido"
            checked={form.noTerm}
            onChange={(noTerm) => setForm((current) => ({ ...current, noTerm }))}
          />
        </div>
        <fieldset className="grid gap-1">
          <legend className="font-semibold">Usos concedidos</legend>
          <UseCheckbox
            label="A autorização cobre a exibição da letra e da cifra."
            checked={form.uses.display}
            onChange={allow('display')}
          />
          {errors.display && <p className="field-error">{errors.display}</p>}
          <UseCheckbox
            label="Transposição: usar a música em outro tom."
            checked={form.uses.transposition}
            onChange={allow('transposition')}
          />
          <UseCheckbox
            label="Cópia offline no aparelho."
            checked={form.uses.offline}
            onChange={allow('offline')}
          />
          <UseCheckbox
            label="Exportação em PDF."
            checked={form.uses.pdfExport}
            onChange={allow('pdfExport')}
          />
        </fieldset>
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
