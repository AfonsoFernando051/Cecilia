import type { TemplateModeration } from '@missa/api-client';
import type { ReviewDecision, User } from '@missa/domain';
import type { Transactions } from '../../kernel/application/ports';
import type { AccountNames, TemplateAuditLog, TemplatesForReview } from './ports';

export interface TemplateModerationDependencies {
  readonly templates: TemplatesForReview;
  readonly accounts: AccountNames;
  readonly audit: TemplateAuditLog;
  readonly transactions: Transactions;
  readonly removedAccountName: string;
  /** O registro da aprovação, no idioma do servidor. */
  readonly approvedNote: string;
}

/** A moderação dos templates de momentos (BR78), à parte da fila das músicas. */
export class TemplateModerationDesk {
  constructor(private readonly deps: TemplateModerationDependencies) {}

  async describe(moderator: User): Promise<TemplateModeration> {
    const { templates, accounts, audit, removedAccountName } = this.deps;
    const pending = await templates.pending();
    const published = await templates.published();
    const history = await audit.recentTemplates();
    const names = await templates.names(history.map(({ submissionId }) => submissionId));
    const people = await accounts.displayNames([
      ...[...pending, ...published].flatMap(({ authorId }) => authorId ?? []),
      ...history.map(({ actorId }) => actorId),
    ]);
    const nameOf = (id: string | null) => (id && people.get(id)) || removedAccountName;
    return {
      submissions: pending.map(({ template, templateId, authorId, submittedAt }) => ({
        template,
        submittedAt,
        authorName: nameOf(authorId),
        ownSubmission: authorId === moderator.id,
        published: published.find((entry) => entry.templateId === templateId)?.template ?? null,
      })),
      published: published.map(({ template, authorId }) => ({
        template,
        authorName: authorId && nameOf(authorId),
      })),
      history: history.map(({ id, occurredAt, actorId, action, submissionId, note }) => ({
        id,
        at: occurredAt.toISOString(),
        actorName: nameOf(actorId),
        action,
        templateName: names.get(submissionId) ?? null,
        note,
      })),
    };
  }

  review(moderator: User, submissionId: string, decision: ReviewDecision): Promise<void> {
    const { templates, audit, transactions, approvedNote } = this.deps;
    return transactions.run(async () => {
      const approved = decision.kind === 'approve';
      if (approved) await templates.approve(submissionId);
      else await templates.reject(submissionId, decision.reason);
      await audit.recordTemplate({
        actorId: moderator.id,
        action: approved ? 'template-approved' : 'template-rejected',
        submissionId,
        note: approved ? approvedNote : decision.reason,
      });
    });
  }

  takeDown(moderator: User, submissionId: string, reason: string): Promise<void> {
    const { templates, audit, transactions } = this.deps;
    return transactions.run(async () => {
      await templates.takeDown(submissionId, reason);
      await audit.recordTemplate({
        actorId: moderator.id,
        action: 'template-taken-down',
        submissionId,
        note: reason,
      });
    });
  }
}
