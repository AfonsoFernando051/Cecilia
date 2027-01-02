import type { PublicMomentTemplate } from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { AuthoredSubmission, TemplateSubmission, TemplateSubmissionRepository } from './ports';
import { toPublicTemplate } from './public-template';

interface ReviewableTemplate {
  readonly template: PublicMomentTemplate;
  readonly templateId: string | null;
  readonly authorId: string | null;
  readonly submittedAt: string;
}

const toReviewable = (submission: AuthoredSubmission): ReviewableTemplate => ({
  template: toPublicTemplate(submission),
  templateId: submission.templateId,
  authorId: submission.authorId,
  submittedAt: submission.submittedAt,
});

/**
 * O que a moderação lê e decide sobre os templates (BR78). Roda na transação de quem chama, que
 * também grava a auditoria.
 */
export class TemplateReview {
  constructor(private readonly submissions: TemplateSubmissionRepository) {}

  async pending(): Promise<ReviewableTemplate[]> {
    return (await this.submissions.withStatus('pending')).map(toReviewable);
  }

  async published(): Promise<ReviewableTemplate[]> {
    return (await this.submissions.withStatus('approved')).map(toReviewable);
  }

  names(submissionIds: readonly string[]): Promise<Map<string, string>> {
    return this.submissions.names(submissionIds);
  }

  /** A aprovada anterior do mesmo template dá lugar a esta. */
  async approve(submissionId: string): Promise<void> {
    const { templateId } = await this.locked(submissionId, 'pending', 'template-not-in-review');
    const sent = templateId ? await this.submissions.ofTemplates([templateId]) : [];
    const previous = sent.find(({ status }) => status === 'approved');
    if (previous) await this.submissions.setStatus(previous.id, 'replaced', null);
    await this.submissions.setStatus(submissionId, 'approved', null);
  }

  async reject(submissionId: string, reason: string): Promise<void> {
    await this.locked(submissionId, 'pending', 'template-not-in-review');
    await this.submissions.setStatus(submissionId, 'rejected', reason);
  }

  async takeDown(submissionId: string, reason: string): Promise<void> {
    await this.locked(submissionId, 'approved', 'template-not-shared');
    await this.submissions.setStatus(submissionId, 'taken-down', reason);
  }

  private async locked(
    submissionId: string,
    expected: TemplateSubmission['status'],
    refusal: string,
  ): Promise<TemplateSubmission> {
    const submission = requireFound(await this.submissions.lock(submissionId));
    if (submission.status !== expected) throw new ApplicationError('conflict', refusal);
    return submission;
  }
}
