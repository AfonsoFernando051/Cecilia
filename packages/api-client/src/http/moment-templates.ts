import {
  MOMENT_TEMPLATE_TYPES,
  type MomentTemplate,
  type MomentTemplateContent,
  type MomentTemplateType,
} from '@missa/domain';
import type { MomentTemplatesApi } from '../ports';
import { requester, type Send } from './http';
import { integer, listOf, oneOf, record, text } from './responses';

const isKnownType = (value: unknown) =>
  MOMENT_TEMPLATE_TYPES.some((type: MomentTemplateType) => type === record(value).type);

function parseTemplate(value: unknown): MomentTemplate {
  const template = record(value);
  return {
    id: text(template.id),
    type: oneOf(MOMENT_TEMPLATE_TYPES, template.type),
    name: text(template.name),
    description: template.description === '' ? '' : text(template.description),
    moments: listOf(text)(template.moments),
    revision: integer(template.revision),
    updatedAt: text(template.updatedAt),
  };
}

/** Um servidor mais novo pode ter tipos que esta versão não conhece: eles ficam de fora. */
const parseTemplates = (value: unknown) =>
  listOf((item) => item)(value)
    .filter(isKnownType)
    .map(parseTemplate);

const contentOf = ({ name, description, moments }: MomentTemplateContent) => ({
  name,
  description,
  moments,
});

const templatePath = (templateId: string) => `/moment-templates/${encodeURIComponent(templateId)}`;

/** Os templates de momentos no modo real (BR73, ADR-059). */
export function createHttpMomentTemplatesApi(send: Send): MomentTemplatesApi {
  const ask = requester(send);
  return {
    list: () => ask('/moment-templates', parseTemplates),
    create: ({ type, ...content }) =>
      ask(
        '/moment-templates',
        parseTemplate,
        { method: 'POST', body: { type, ...contentOf(content) } },
        201,
      ),
    save: (templateId, { revision, ...content }) =>
      ask(templatePath(templateId), parseTemplate, {
        method: 'PUT',
        body: { ...contentOf(content), revision },
      }),
    remove: (templateId) =>
      ask(templatePath(templateId), () => undefined, { method: 'DELETE' }, 204),
  };
}
