'use client';

import {
  queryKeys,
  type CreateMomentTemplateInput,
  type SaveMomentTemplateInput,
} from '@missa/api-client';
import { TEMPLATE_NAME_MAX, type MomentTemplate } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useApi, useMessages } from '../platform/services';

/** Mudanças nos templates da conta. Cada uma responde se deu certo; a recusa fica em `failure`. */
export function useMomentTemplateActions() {
  const api = useApi();
  const t = useMessages();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);

  /** Uma ação por vez: um segundo toque criaria o template duas vezes. */
  const run = async (work: () => Promise<unknown>): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setFailure(null);
    try {
      await work();
      await queryClient.invalidateQueries({ queryKey: queryKeys.momentTemplates });
      return true;
    } catch (caught) {
      setFailure(caught);
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  return {
    failure,
    pending,
    create: (input: CreateMomentTemplateInput) => run(() => api.momentTemplates.create(input)),
    save: (templateId: string, input: SaveMomentTemplateInput) =>
      run(() => api.momentTemplates.save(templateId, input)),
    copy: ({ type, name, description, moments }: MomentTemplate) =>
      run(() =>
        api.momentTemplates.create({
          type,
          name: t.momentTemplates.copyName(name).slice(0, TEMPLATE_NAME_MAX),
          description,
          moments,
        }),
      ),
    remove: (templateId: string) => run(() => api.momentTemplates.remove(templateId)),
    /** Envia a cópia para a moderação, nova ou como atualização da que é de todos (BR78). */
    submit: (templateId: string) => run(() => api.momentTemplates.submit(templateId)),
    cancelSubmission: (templateId: string) =>
      run(() => api.momentTemplates.cancelSubmission(templateId)),
    stopSharing: (templateId: string) => run(() => api.momentTemplates.stopSharing(templateId)),
  };
}
