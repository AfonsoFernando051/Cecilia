import {
  checkMomentTemplate,
  TEMPLATES_PER_ACCOUNT_MAX,
  type MomentTemplateContent,
  type MomentTemplateType,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { MomentTemplatesApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

const refuse = (code: string) => new ApiError('validation', code);

function validContent(
  type: MomentTemplateType,
  { name, description, moments }: MomentTemplateContent,
) {
  const checked = checkMomentTemplate(type, { name, description, moments });
  if (!checked.ok) throw refuse(checked.error);
  return checked.value;
}

/** Templates de momentos em memória, com as regras e recusas do servidor (BR73). */
export function createMomentTemplatesApi(ctx: MockContext): MomentTemplatesApi {
  const own = () => {
    const { momentTemplates } = ctx.db();
    const { id } = ctx.requireUser();
    const templates = momentTemplates.get(id) ?? new Map();
    momentTemplates.set(id, templates);
    return templates;
  };
  return {
    async list() {
      await ctx.simulate();
      // O último gravado vem primeiro.
      return copy([...own().values()].reverse());
    },
    async create({ type, ...input }) {
      await ctx.simulate();
      const templates = own();
      const content = validContent(type, input);
      if (templates.size >= TEMPLATES_PER_ACCOUNT_MAX) throw refuse('template-limit');
      const id = ctx.createId('moment-template');
      const template = {
        id,
        type,
        ...content,
        revision: 1,
        updatedAt: ctx.now().toISOString(),
      };
      templates.set(id, template);
      return copy(template);
    },
    async save(templateId, { revision, ...input }) {
      await ctx.simulate();
      const templates = own();
      const stored = templates.get(templateId);
      if (!stored) throw new ApiError('not_found');
      const content = validContent(stored.type, input);
      if (stored.revision !== revision) throw new ApiError('conflict', 'stale-template');
      const template = {
        ...stored,
        ...content,
        revision: revision + 1,
        updatedAt: ctx.now().toISOString(),
      };
      templates.delete(templateId);
      templates.set(templateId, template);
      return copy(template);
    },
    async remove(templateId) {
      await ctx.simulate();
      if (!own().delete(templateId)) throw new ApiError('not_found');
    },
  };
}
