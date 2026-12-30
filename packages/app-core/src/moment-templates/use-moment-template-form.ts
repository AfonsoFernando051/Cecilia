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
  const [type, chooseType] = useState<MomentTemplateType>(template?.type ?? 'retreat');
  const [name, setName] = useState(template?.name ?? '');
  const [description, setDescription] = useState(template?.description ?? '');
  // Os momentos são os de um repertório ainda sem músicas: valem as mesmas ações e regras.
  const [moments, setMoments] = useState<readonly string[]>(template?.moments ?? []);
  const draftWith = (current: readonly string[]): SetlistDraft => ({
    items: [],
    moments: current,
    ...(type === 'mass' ? { momentsType: type } : {}),
  });

  return {
    type,
    /** Entre a missa e os outros, os momentos não servem: a lista recomeça. */
    setType: (next: MomentTemplateType) => {
      if ((next === 'mass') !== (type === 'mass')) setMoments([]);
      chooseType(next);
    },
    name,
    setName,
    description,
    setDescription,
    draft: draftWith(moments),
    /** Troca todos de uma vez, como na marcação dos momentos da missa. */
    chooseMoments: (next: readonly string[]) => setMoments(next),
    dispatch: (action: SetlistDraftAction) =>
      setMoments((current) => setlistDraftReducer(draftWith(current), action).moments ?? []),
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
