'use client';

import { queryKeys, type TemplateSubmission } from '@missa/api-client';
import { templateChanges } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { momentLabel } from '../moment-templates/moment-label';
import { useApi, useMessages } from '../platform/services';
import type { ModerationErrors } from './moderation';

/** Envios de templates, os que são de todos e as decisões (BR78). */
export function useTemplateModeration() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.templateModeration,
    queryFn: () => api.moderation.templates(),
    // Envios chegam de outras pessoas; a lista é sempre buscada de novo.
    staleTime: 0,
  });
}

/** Decisões sobre um template, com o motivo conferido antes de chamar o servidor. */
export function useTemplateModerationActions() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<ModerationErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const run = async (found: ModerationErrors, action: () => Promise<void>): Promise<boolean> => {
    setErrors(found);
    if (found.reason) return false;
    setPending(true);
    setFailure(null);
    try {
      await action();
      await Promise.all(
        [queryKeys.templateModeration, queryKeys.momentTemplates].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      return true;
    } catch (caught) {
      setFailure(caught);
      return false;
    } finally {
      setPending(false);
    }
  };
  const reasonErrors = (reason: string): ModerationErrors =>
    reason.trim() ? {} : { reason: t.moderation.missingReason };

  return {
    errors,
    failure,
    pending,
    approve: (submissionId: string) =>
      run({}, () => api.moderation.reviewTemplate(submissionId, { kind: 'approve' })),
    reject: (submissionId: string, reason: string) =>
      run(reasonErrors(reason), () =>
        api.moderation.reviewTemplate(submissionId, { kind: 'reject', reason }),
      ),
    takeDown: (submissionId: string, reason: string) =>
      run(reasonErrors(reason), () => api.moderation.takeDownTemplate(submissionId, reason)),
  };
}

/** O que a atualização muda na versão de todos, em frases; vazio num template novo. */
export function templateChangeLines(
  { template, published }: Pick<TemplateSubmission, 'template' | 'published'>,
  t: Messages,
): string[] {
  if (!published) return [];
  const texts = t.moderation.templates;
  const { name, description, added, removed, reordered } = templateChanges(published, template);
  const list = (moments: readonly string[]) =>
    moments.map((moment) => momentLabel(t, template.type, moment)).join(', ');
  return [
    ...(name === null ? [] : [texts.changedName(name)]),
    ...(description === null
      ? []
      : [description ? texts.changedDescription(description) : texts.addedDescription]),
    ...(added.length > 0 ? [texts.addedMoments(list(added))] : []),
    ...(removed.length > 0 ? [texts.removedMoments(list(removed))] : []),
    ...(reordered ? [texts.reordered] : []),
  ];
}
