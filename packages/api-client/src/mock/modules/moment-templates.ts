import {
  checkMomentTemplate,
  describeSharing,
  isSameTemplate,
  PENDING_TEMPLATES_MAX,
  TEMPLATES_PER_ACCOUNT_MAX,
  type MomentTemplateContent,
  type MomentTemplateType,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { MomentTemplatesApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';
import { createTemplateSubmissions, toPublicTemplate } from './template-submissions';

const refuse = (code: string) => new ApiError('validation', code);

function validContent(
  type: MomentTemplateType,
  { name, description, moments }: MomentTemplateContent,
) {
  const checked = checkMomentTemplate(type, { name, description, moments });
  if (!checked.ok) throw refuse(checked.error);
  return checked.value;
}

/** Templates de momentos em memória, com as regras e recusas do servidor (BR73, BR78). */
export function createMomentTemplatesApi(ctx: MockContext): MomentTemplatesApi {
  const own = () => {
    const { momentTemplates } = ctx.db();
    const { id } = ctx.requireUser();
    const templates = momentTemplates.get(id) ?? new Map();
    momentTemplates.set(id, templates);
    return templates;
  };
  const submissions = createTemplateSubmissions(ctx);
  const open = (templateId: string) => {
    const template = own().get(templateId);
    if (!template) throw new ApiError('not_found');
    const sent = submissions.ofTemplate(templateId);
    return {
      template,
      pending: sent.find(({ status }) => status === 'pending'),
      approved: sent.find(({ status }) => status === 'approved'),
    };
  };
  return {
    async list() {
      await ctx.simulate();
      // O último gravado vem primeiro.
      return copy(
        [...own().values()].reverse().map((template) => ({
          ...template,
          sharing: describeSharing(submissions.ofTemplate(template.id)),
        })),
      );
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
      const db = ctx.db();
      db.templateSubmissions = db.templateSubmissions.filter(
        (submission) => submission.templateId !== templateId,
      );
    },
    async listPublic() {
      await ctx.simulate();
      ctx.requireUser();
      return copy(
        submissions
          .withStatus('approved')
          .map(toPublicTemplate)
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      );
    },
    async submit(templateId) {
      await ctx.simulate();
      const { id: ownerId } = ctx.requireUser();
      const { template, pending, approved } = open(templateId);
      if (pending) throw new ApiError('conflict', 'template-in-review');
      if (approved && isSameTemplate(approved, template)) throw refuse('template-already-shared');
      const waiting = submissions
        .withStatus('pending')
        .filter((submission) => submission.ownerId === ownerId);
      if (waiting.length >= PENDING_TEMPLATES_MAX) throw refuse('template-review-limit');
      ctx.db().templateSubmissions.push({
        ...copy(toPublicTemplate(template)),
        id: ctx.createId('template-submission'),
        templateId,
        ownerId,
        status: 'pending',
        reason: null,
        submittedAt: ctx.now().toISOString(),
      });
    },
    async cancelSubmission(templateId) {
      await ctx.simulate();
      const { pending } = open(templateId);
      if (!pending) throw new ApiError('conflict', 'template-not-in-review');
      submissions.setStatus(pending.id, 'cancelled');
    },
    async stopSharing(templateId) {
      await ctx.simulate();
      const { pending, approved } = open(templateId);
      if (!approved) throw new ApiError('conflict', 'template-not-shared');
      submissions.setStatus(approved.id, 'withdrawn');
      if (pending) submissions.setStatus(pending.id, 'cancelled');
    },
  };
}
