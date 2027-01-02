import {
  checkMomentTemplate,
  describeSharing,
  TEMPLATES_PER_ACCOUNT_MAX,
  type MomentTemplate,
  type MomentTemplateContent,
  type MomentTemplateType,
} from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type { MomentTemplateRepository, TemplateSubmissionRepository } from './ports';

export interface MomentTemplatesDependencies {
  readonly templates: MomentTemplateRepository;
  readonly submissions: TemplateSubmissionRepository;
  readonly ids: Ids;
  readonly clock: Clock;
  readonly transactions: Transactions;
}

export interface CreateMomentTemplate extends MomentTemplateContent {
  readonly type: MomentTemplateType;
}

export interface SaveMomentTemplate extends MomentTemplateContent {
  /** A revisão que a pessoa viu; se mudou, a gravação é recusada. */
  readonly revision: number;
}

const invalid = (code: string) => new ApplicationError('invalid', code);

function validContent(
  type: MomentTemplateType,
  { name, description, moments }: MomentTemplateContent,
) {
  const checked = checkMomentTemplate(type, { name, description, moments });
  if (!checked.ok) throw invalid(checked.error);
  return checked.value;
}

/** Templates de momentos da conta (BR73, ADR-059): só a dona os lê ou muda. */
export class MomentTemplates {
  constructor(private readonly deps: MomentTemplatesDependencies) {}

  /** Com o que aconteceu a cada um no compartilhamento (BR78). */
  async list(userId: string): Promise<MomentTemplate[]> {
    const templates = await this.deps.templates.listOf(userId);
    const sent = await this.deps.submissions.ofTemplates(templates.map(({ id }) => id));
    return templates.map((template) => ({
      ...template,
      sharing: describeSharing(sent.filter(({ templateId }) => templateId === template.id)),
    }));
  }

  create(userId: string, input: CreateMomentTemplate): Promise<MomentTemplate> {
    const { templates, ids, transactions } = this.deps;
    return transactions.run(async () => {
      const content = validContent(input.type, input);
      await templates.lockOwner(userId);
      if ((await templates.count(userId)) >= TEMPLATES_PER_ACCOUNT_MAX) {
        throw invalid('template-limit');
      }
      const template = {
        id: ids.next(),
        type: input.type,
        ...content,
        revision: 1,
        updatedAt: this.now(),
      };
      await templates.insert(template, userId);
      return template;
    });
  }

  save(userId: string, templateId: string, input: SaveMomentTemplate): Promise<MomentTemplate> {
    const { templates, transactions } = this.deps;
    return transactions.run(async () => {
      const { id, type, revision } = requireFound(
        await templates.find(templateId, userId, 'write'),
      );
      const content = validContent(type, input);
      if (revision !== input.revision) throw new ApplicationError('conflict', 'stale-template');
      const template = { id, type, ...content, revision: revision + 1, updatedAt: this.now() };
      await templates.replace(template);
      return template;
    });
  }

  remove(userId: string, templateId: string): Promise<void> {
    const { templates, transactions } = this.deps;
    return transactions.run(async () => {
      requireFound(await templates.find(templateId, userId, 'write'));
      await templates.delete(templateId);
    });
  }

  /** Na eliminação da conta, depois do prazo (ADR-022): só as cópias aprovadas ficam (BR78). */
  eraseOf(userId: string): Promise<void> {
    const { templates, submissions, transactions } = this.deps;
    return transactions.run(async () => {
      await templates.lockOwner(userId);
      await submissions.releaseApprovedOf(userId);
      await templates.deleteAllOf(userId);
    });
  }

  private now(): string {
    return this.deps.clock.now().toISOString();
  }
}
