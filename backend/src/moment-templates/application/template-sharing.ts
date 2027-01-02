import {
  isSameTemplate,
  PENDING_TEMPLATES_MAX,
  type MomentTemplate,
  type PublicMomentTemplate,
} from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type {
  MomentTemplateRepository,
  TemplateSubmission,
  TemplateSubmissionRepository,
} from './ports';
import { toPublicTemplate } from './public-template';

export interface TemplateSharingDependencies {
  readonly templates: Pick<MomentTemplateRepository, 'find' | 'lockOwner'>;
  readonly submissions: TemplateSubmissionRepository;
  readonly ids: Ids;
  readonly clock: Clock;
  readonly transactions: Transactions;
}

/** O template travado e os envios que ainda contam. */
interface Opened {
  readonly template: MomentTemplate;
  readonly pending: TemplateSubmission | undefined;
  readonly approved: TemplateSubmission | undefined;
}

/** Compartilhar um template com todos, pela moderação (BR78): o que cabe a quem o criou. */
export class TemplateSharing {
  constructor(private readonly deps: TemplateSharingDependencies) {}

  async listPublic(): Promise<PublicMomentTemplate[]> {
    return (await this.deps.submissions.withStatus('approved')).map(toPublicTemplate);
  }

  /** Envia uma cópia; editar o template depois não a muda. */
  submit(userId: string, templateId: string): Promise<void> {
    const { submissions, templates, ids, clock, transactions } = this.deps;
    return transactions.run(async () => {
      await templates.lockOwner(userId);
      const { template, pending, approved } = await this.open(userId, templateId);
      if (pending) throw new ApplicationError('conflict', 'template-in-review');
      if (approved && isSameTemplate(approved, template)) {
        throw new ApplicationError('invalid', 'template-already-shared');
      }
      if ((await submissions.countPendingOf(userId)) >= PENDING_TEMPLATES_MAX) {
        throw new ApplicationError('invalid', 'template-review-limit');
      }
      await submissions.insert({
        ...toPublicTemplate(template),
        id: ids.next(),
        templateId,
        status: 'pending',
        reason: null,
        submittedAt: clock.now().toISOString(),
      });
    });
  }

  cancel(userId: string, templateId: string): Promise<void> {
    return this.deps.transactions.run(async () => {
      const { pending } = await this.open(userId, templateId);
      if (!pending) throw new ApplicationError('conflict', 'template-not-in-review');
      await this.deps.submissions.setStatus(pending.id, 'cancelled', null);
    });
  }

  /** Tira do ar a cópia pública e, com ela, a atualização que esperava análise. */
  stop(userId: string, templateId: string): Promise<void> {
    const { submissions, transactions } = this.deps;
    return transactions.run(async () => {
      const { pending, approved } = await this.open(userId, templateId);
      if (!approved) throw new ApplicationError('conflict', 'template-not-shared');
      await submissions.setStatus(approved.id, 'withdrawn', null);
      if (pending) await submissions.setStatus(pending.id, 'cancelled', null);
    });
  }

  private async open(userId: string, templateId: string): Promise<Opened> {
    const { templates, submissions } = this.deps;
    const template = requireFound(await templates.find(templateId, userId, 'write'));
    const sent = await submissions.ofTemplates([templateId]);
    return {
      template,
      pending: sent.find(({ status }) => status === 'pending'),
      approved: sent.find(({ status }) => status === 'approved'),
    };
  }
}
