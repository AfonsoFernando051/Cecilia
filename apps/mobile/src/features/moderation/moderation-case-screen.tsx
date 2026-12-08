import type { ModerationCase, RecordedRights } from '@missa/api-client';
import {
  describeRights,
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
  const t = useMessages();
  const { song, authorName, published, pending, reports, rights } = found;
  // Fica no topo porque as seções somem quando não há mais o que decidir.
  const [done, setDone] = useState<string | null>(null);

  return (
    <>
      <Heading>{song.title}</Heading>
      <Muted>{song.artist}</Muted>
      <Badge label={t.songStatuses[song.status]} />
      {authorName && <Muted>Enviada por {authorName}</Muted>}
      {done && <StatusMessage>{done}</StatusMessage>}
      {published && <Sheet title="Versão publicada" version={published} />}
      {pending && <Sheet title="Em análise" version={pending} />}
      <ListenLinks links={song.links} />
      {song.status !== 'removed' && (
        <SongLinksEditor key={song.id} songId={songId} links={song.links} />
      )}
      {rights && <RecordedAuthorization rights={rights} />}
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
    <>
      <Heading>Autorização registrada</Heading>
      <Panel>
        {rows.map(([label, value]) => (
          <View key={label}>
            <Muted>{label}</Muted>
            <Body>{value}</Body>
          </View>
        ))}
        <Muted>Usos concedidos</Muted>
        {described.uses.map((use) => (
          <Body key={use}>{use}</Body>
        ))}
      </Panel>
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

const BLANK: ApprovalFields = {
  grantor: '',
  evidence: '',
  attribution: '',
  territory: '',
  expiresOn: '',
  noTerm: false,
  uses: { display: false, transposition: false, offline: false, pdfExport: false },
};

function Review({ songId, versionId, onDone }: DecisionProps & { versionId: string }) {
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
    if (await actions.approve(versionId, form)) onDone('Cifra aprovada e publicada.');
  };
  const reject = async () => {
    if (await actions.reject(versionId, reason)) onDone('Cifra recusada.');
  };

  return (
    <>
      <Heading>Decisão</Heading>
      <TextField
        label="Quem autorizou"
        hint='Nome e condição, como "autor da obra".'
        value={form.grantor}
        onChangeText={text('grantor')}
        error={errors.grantor}
      />
      <TextField
        label="Evidência da autorização"
        hint="Onde está registrada a autorização. Visível só para moderadores."
        value={form.evidence}
        onChangeText={text('evidence')}
        error={errors.evidence}
      />
      <TextField
        label="Atribuição exigida"
        hint="Texto que o titular exige ao exibir a obra."
        value={form.attribution}
        onChangeText={text('attribution')}
        error={errors.attribution}
      />
      <TextField
        label="Território"
        hint='Códigos de país separados por vírgula, como BR, ou "mundo".'
        value={form.territory}
        onChangeText={text('territory')}
        autoCapitalize="characters"
        error={errors.territory}
      />
      <TextField
        label="Válida até (AAAA-MM-DD)"
        value={form.noTerm ? '' : form.expiresOn}
        onChangeText={text('expiresOn')}
        editable={!form.noTerm}
        keyboardType="numbers-and-punctuation"
        error={errors.expiresOn}
      />
      <SwitchRow
        label="Sem prazo definido"
        value={form.noTerm}
        onChange={(noTerm) => setForm((current) => ({ ...current, noTerm }))}
      />
      <Heading>Usos concedidos</Heading>
      <SwitchRow
        label="A autorização cobre a exibição da letra e da cifra."
        accessibilityLabel="A autorização cobre a exibição da letra e da cifra"
        value={form.uses.display}
        onChange={allow('display')}
      />
      {errors.display && <Muted>{errors.display}</Muted>}
      <SwitchRow
        label="Transposição: usar a música em outro tom."
        accessibilityLabel="Transposição: usar a música em outro tom"
        value={form.uses.transposition}
        onChange={allow('transposition')}
      />
      <SwitchRow
        label="Cópia offline no aparelho."
        accessibilityLabel="Cópia offline no aparelho"
        value={form.uses.offline}
        onChange={allow('offline')}
      />
      <SwitchRow
        label="Exportação em PDF."
        accessibilityLabel="Exportação em PDF"
        value={form.uses.pdfExport}
        onChange={allow('pdfExport')}
      />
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
