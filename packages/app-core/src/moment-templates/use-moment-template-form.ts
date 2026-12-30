'use client';

import {
  setlistDraftReducer,
  TEMPLATE_MOMENTS_MAX,
  type MomentTemplate,
  type MomentTemplateType,
  type SetlistDraft,
  type SetlistDraftAction,
} from '@missa/domain';
import { useState } from 'react';
import { useMomentTemplateActions } from './use-moment-template-actions';

/** O formulário de um template novo (`null`) ou de um que já existe, que mantém o tipo (BR73). */
export function useMomentTemplateForm(template: MomentTemplate | null) {
  const { create, save, failure, pending } = useMomentTemplateActions();
  const [type, setType] = useState<MomentTemplateType>(template?.type ?? 'retreat');
  const [name, setName] = useState(template?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? '');
  // Os momentos são os de um repertório ainda sem músicas: valem as mesmas ações e regras.
  const [draft, setDraft] = useState<SetlistDraft>({
    items: [],
    moments: template?.moments ?? [],
  });
  const moments = draft.moments ?? [];

  return {
    type,
    setType,
    name,
    setName,
    description,
    setDescription,
    draft,
    dispatch: (action: SetlistDraftAction) =>
      setDraft((current) => setlistDraftReducer(current, action)),
    isFull: moments.length >= TEMPLATE_MOMENTS_MAX,
    canSave: name.trim() !== '' && moments.length > 0 && !pending,
    failure,
    pending,
    submit: () => {
      const content = { name, description, moments };
      return template
        ? save(template.id, { ...content, revision: template.revision })
        : create({ type, ...content });
    },
  };
}
