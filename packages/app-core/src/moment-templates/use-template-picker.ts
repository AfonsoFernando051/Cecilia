'use client';

import { templateTypesOf, type EventType, type MomentTemplateType } from '@missa/domain';
import { useState } from 'react';
import { useMessages } from '../platform/services';
import { useMomentTemplates, usePublicMomentTemplates } from './use-moment-templates';

/** Os da conta ou os aprovados para todos. */
export type TemplateSource = 'own' | 'public';

/** A escolha de um template no repertório do evento (BR74, BR78). */
export function useTemplatePicker(
  eventType: EventType,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const t = useMessages();
  const [source, setSource] = useState<TemplateSource>('own');
  const [type, setType] = useState<MomentTemplateType | ''>('');
  const own = useMomentTemplates({ enabled: enabled && source === 'own' });
  const everyone = usePublicMomentTemplates({ enabled: enabled && source === 'public' });
  const isPublic = source === 'public';
  const query = isPublic ? everyone : own;
  const types = templateTypesOf(eventType);
  // Só o ensaio recebe mais de um tipo, e só a lista de todos cresce a ponto de pedir filtro.
  const typeFilters = isPublic && types.length > 1 ? types : [];
  const wanted = typeFilters.length > 0 && type ? [type] : types;
  const texts = t.momentTemplates;
  const [only, ...others] = wanted;
  const typeName = only && others.length === 0 ? t.eventTypes[only].toLowerCase() : null;
  const emptyMessage = isPublic
    ? typeName
      ? texts.nonePublicForType(typeName)
      : texts.nonePublic
    : typeName
      ? texts.noneForType(typeName)
      : texts.none;

  return {
    source,
    setSource,
    type,
    setType,
    typeFilters,
    query,
    options: (query.data ?? []).filter((template) => wanted.includes(template.type)),
    emptyMessage,
    listLabel: isPublic ? texts.publicListLabel : texts.listLabel,
  };
}
