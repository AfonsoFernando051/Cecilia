import {
  MOMENT_TEMPLATE_TYPES,
  type MomentTemplate,
  type MomentTemplateContent,
  type MomentTemplateType,
  type PublicMomentTemplate,
  type TemplateSharing,
} from '@missa/domain';
import type { MomentTemplatesApi } from '../ports';
import { requester, type Send } from './http';
import { flag, integer, listOf, nullable, oneOf, record, text } from './responses';

export const isKnownType = (value: unknown) =>
  MOMENT_TEMPLATE_TYPES.some((type: MomentTemplateType) => type === record(value).type);

export function parsePublicTemplate(value: unknown): PublicMomentTemplate {
  const template = record(value);
  return {
    id: text(template.id),
    type: oneOf(MOMENT_TEMPLATE_TYPES, template.type),
    name: text(template.name),
    description: template.description === '' ? '' : text(template.description),
    moments: listOf(text)(template.moments),
  };
}

function parseSharing(value: unknown): TemplateSharing {
  const sharing = record(value);
  return {
    published: flag(sharing.published),
    review: oneOf(['none', 'pending', 'rejected', 'taken-down'], sharing.review),
    reason: nullable(text)(sharing.reason),
  };
}

function parseTemplate(value: unknown): MomentTemplate {
  const template = record(value);
  return {
    ...parsePublicTemplate(value),
    revision: integer(template.revision),
    updatedAt: text(template.updatedAt),
    ...(template.sharing === undefined ? {} : { sharing: parseSharing(template.sharing) }),
  };
}

/** Um servidor mais novo pode ter tipos que esta versão não conhece: eles ficam de fora. */
const knownOf =
  <Template>(parse: (item: unknown) => Template) =>
  (value: unknown) =>
    listOf((item) => item)(value)
      .filter(isKnownType)
      .map(parse);

const contentOf = ({ name, description, moments }: MomentTemplateContent) => ({
  name,
  description,
  moments,
});

const templatePath = (templateId: string) => `/moment-templates/${encodeURIComponent(templateId)}`;

/** Os templates de momentos no modo real (BR73, BR78, ADR-059). */
export function createHttpMomentTemplatesApi(send: Send): MomentTemplatesApi {
  const ask = requester(send);
  const act = (method: 'POST' | 'DELETE', templateId: string, what: string) =>
    ask(`${templatePath(templateId)}/${what}`, () => undefined, { method }, 204);
  return {
    list: () => ask('/moment-templates', knownOf(parseTemplate)),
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
    listPublic: () => ask('/moment-templates?scope=public', knownOf(parsePublicTemplate)),
    submit: (templateId) => act('POST', templateId, 'submission'),
    cancelSubmission: (templateId) => act('DELETE', templateId, 'submission'),
    stopSharing: (templateId) => act('DELETE', templateId, 'publication'),
  };
}
