import type { SharedTemplate, TemplateModeration, TemplateSubmission } from '@missa/api-client';
import {
  formatShortDate,
  momentLabel,
  templateChangeLines,
  useMessages,
  useTemplateModeration,
  useTemplateModerationActions,
} from '@missa/app-core';
import type { PublicMomentTemplate } from '@missa/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { TextField } from '../../ui/text-field';

/** Os templates de momentos enviados para todos (BR78), à parte da fila das músicas. */
export function TemplateModerationSection() {
  const t = useMessages();
  const desk = useTemplateModeration();
  const [done, setDone] = useState<string | null>(null);
  return (
    <>
      <Heading>{t.moderation.templates.title}</Heading>
      {done && <StatusMessage>{done}</StatusMessage>}
      {desk.isPending && <LoadingState label={t.moderation.templates.loading} />}
      {desk.isError && <ErrorState error={desk.error} onRetry={() => void desk.refetch()} />}
      {desk.data && <TemplateLists desk={desk.data} onDone={setDone} />}
    </>
  );
}

interface CardProps {
  /** O que foi decidido, para anunciar: o cartão sai da lista. */
  readonly onDone: (message: string) => void;
}

function TemplateLists({ desk, onDone }: CardProps & { readonly desk: TemplateModeration }) {
  const t = useMessages();
  const texts = t.moderation.templates;
  return (
    <>
      <Strong accessibilityRole="header">{texts.waiting}</Strong>
      {desk.submissions.length === 0 && <Muted>{texts.nothingWaiting}</Muted>}
      {desk.submissions.map((submission) => (
        <SubmissionCard key={submission.template.id} submission={submission} onDone={onDone} />
      ))}
      <Strong accessibilityRole="header">{texts.published}</Strong>
      {desk.published.length === 0 && <Muted>{texts.nonePublished}</Muted>}
      {desk.published.map((shared) => (
        <SharedCard key={shared.template.id} shared={shared} onDone={onDone} />
      ))}
      <Strong accessibilityRole="header">{texts.history}</Strong>
      {desk.history.length === 0 && <Muted>{texts.noHistory}</Muted>}
      {desk.history.map(({ id, action, templateName, note, actorName, at }) => (
        <Panel key={id}>
          <Strong>
            {`${t.templateAuditActions[action]} · ${templateName ?? texts.deletedTemplate}`}
          </Strong>
          <Body>{note}</Body>
          <Muted>{`${actorName} · ${formatShortDate(at, t)}`}</Muted>
        </Panel>
      ))}
    </>
  );
}

function TemplateSummary({ template }: { readonly template: PublicMomentTemplate }) {
  const t = useMessages();
  const { type, name, description, moments } = template;
  return (
    <>
      <Strong>{name}</Strong>
      <Muted>{`${t.eventTypes[type]} · ${t.momentTemplates.momentCount(moments.length)}`}</Muted>
      {description !== '' && <Body>{description}</Body>}
      <Muted>{moments.map((moment) => momentLabel(t, type, moment)).join(' · ')}</Muted>
    </>
  );
}

function SubmissionCard({
  submission,
  onDone,
}: CardProps & { readonly submission: TemplateSubmission }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const texts = t.moderation.templates;
  const actions = useTemplateModerationActions();
  const [rejecting, setRejecting] = useState(false);
  const { template, authorName, ownSubmission, published } = submission;
  const { id, name } = template;
  const changes = templateChangeLines(submission, t);
  const approve = async () => {
    if (await actions.approve(id)) {
      onDone(`${t.templateAuditActions['template-approved']}: ${name}.`);
    }
  };
  return (
    <Panel>
      <View style={{ gap: spacing[1] }}>
        <TemplateSummary template={template} />
        <Muted>{published ? texts.update(authorName) : texts.newTemplate(authorName)}</Muted>
      </View>
      {changes.length > 0 && (
        <View style={{ gap: spacing[1] }}>
          <Strong>{texts.changes}</Strong>
          {changes.map((line) => (
            <Body key={line}>{line}</Body>
          ))}
        </View>
      )}
      {ownSubmission && <Body>{texts.ownSubmission}</Body>}
      <Button
        label={texts.approve}
        accessibilityLabel={texts.named(texts.approve, name)}
        disabled={actions.pending}
        onPress={() => void approve()}
      />
      <Button
        label={texts.reject}
        accessibilityLabel={texts.named(texts.reject, name)}
        variant="outline"
        disabled={actions.pending}
        onPress={() => setRejecting(true)}
      />
      {rejecting && (
        <ReasonSheet
          label={texts.reject}
          hint={texts.rejectHint}
          decide={(reason) => actions.reject(id, reason)}
          actions={actions}
          onClose={() => setRejecting(false)}
          onDone={() => onDone(`${t.templateAuditActions['template-rejected']}: ${name}.`)}
        />
      )}
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </Panel>
  );
}

function SharedCard({ shared, onDone }: CardProps & { readonly shared: SharedTemplate }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const texts = t.moderation.templates;
  const actions = useTemplateModerationActions();
  const [takingDown, setTakingDown] = useState(false);
  const { template, authorName } = shared;
  return (
    <Panel>
      <View style={{ gap: spacing[1] }}>
        <TemplateSummary template={template} />
        <Muted>{authorName === null ? texts.noAuthor : texts.sentBy(authorName)}</Muted>
      </View>
      <Button
        label={texts.takeDown}
        accessibilityLabel={texts.named(texts.takeDown, template.name)}
        variant="outline"
        disabled={actions.pending}
        onPress={() => setTakingDown(true)}
      />
      {takingDown && (
        <ReasonSheet
          label={texts.takeDown}
          hint={texts.takeDownHint}
          decide={(reason) => actions.takeDown(template.id, reason)}
          actions={actions}
          onClose={() => setTakingDown(false)}
          onDone={() =>
            onDone(`${t.templateAuditActions['template-taken-down']}: ${template.name}.`)
          }
        />
      )}
      {actions.failure !== null && <ErrorState error={actions.failure} />}
    </Panel>
  );
}

interface ReasonSheetProps {
  readonly label: string;
  readonly hint: string;
  readonly decide: (reason: string) => Promise<boolean>;
  readonly actions: ReturnType<typeof useTemplateModerationActions>;
  readonly onClose: () => void;
  readonly onDone: () => void;
}

/** Recusar e retirar pedem o motivo antes de valer. */
function ReasonSheet({ label, hint, decide, actions, onClose, onDone }: ReasonSheetProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [reason, setReason] = useState('');
  const submit = async () => {
    const done = await decide(reason);
    if (done) onDone();
    // Sem motivo, o erro fica no campo; recusado pelo servidor, no cartão do template.
    if (reason.trim()) onClose();
  };
  return (
    <BottomSheet title={label} onClose={onClose} closeDisabled={actions.pending}>
      <View style={{ gap: spacing[3] }}>
        <TextField
          label={t.moderation.templates.reason}
          hint={hint}
          value={reason}
          maxLength={1000}
          onChangeText={setReason}
          error={actions.errors.reason}
        />
        <Button
          label={label}
          variant="destructive"
          disabled={actions.pending}
          onPress={() => void submit()}
        />
      </View>
    </BottomSheet>
  );
}
