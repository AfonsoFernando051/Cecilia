import type {
  PublicMomentTemplate,
  TemplateAuditAction,
  TemplateSubmissionStatus,
  User,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { MockContext } from '../context';
import type { StoredTemplateSubmission } from '../database';

/** Só o que todos podem ver (BR78). */
export const toPublicTemplate = ({
  id,
  type,
  name,
  description,
  moments,
}: PublicMomentTemplate): PublicMomentTemplate => ({ id, type, name, description, moments });

/** Os envios em memória, para quem compartilha e para quem modera. */
export function createTemplateSubmissions(ctx: MockContext) {
  const withStatus = (status: TemplateSubmissionStatus) =>
    ctx.db().templateSubmissions.filter((submission) => submission.status === status);
  const setStatus = (
    id: string,
    status: TemplateSubmissionStatus,
    reason: string | null = null,
  ) => {
    const db = ctx.db();
    db.templateSubmissions = db.templateSubmissions.map((submission) =>
      submission.id === id ? { ...submission, status, reason } : submission,
    );
  };
  return {
    withStatus,
    setStatus,
    /** Do mais recente ao mais antigo. */
    ofTemplate: (templateId: string) =>
      ctx
        .db()
        .templateSubmissions.filter((submission) => submission.templateId === templateId)
        .reverse(),
    require(id: string, status: TemplateSubmissionStatus, refusal: string) {
      const found = ctx.db().templateSubmissions.find((submission) => submission.id === id);
      if (!found) throw new ApiError('not_found');
      if (found.status !== status) throw new ApiError('conflict', refusal);
      return found;
    },
    record(
      actor: User,
      action: TemplateAuditAction,
      { id }: StoredTemplateSubmission,
      note: string,
    ) {
      ctx.db().templateAudit.unshift({
        id: ctx.createId('audit'),
        at: ctx.now().toISOString(),
        actorName: actor.displayName,
        action,
        submissionId: id,
        note: note.trim(),
      });
    },
  };
}
