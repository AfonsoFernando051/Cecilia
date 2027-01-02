import type { MomentTemplate } from '@missa/domain';
import type {
  MomentTemplateRepository,
  TemplateSubmission,
  TemplateSubmissionRepository,
} from './ports';

/** Os envios em memória, só para os testes dos casos de uso. Cada conta tem os ids que começam com o nome dela. */
export class InMemorySubmissions implements TemplateSubmissionRepository {
  stored: TemplateSubmission[] = [];
  readonly released: string[] = [];

  ofTemplates(templateIds: readonly string[]) {
    return Promise.resolve(
      this.stored.filter(({ templateId }) => templateId && templateIds.includes(templateId)),
    );
  }

  withStatus(status: 'pending' | 'approved') {
    return Promise.resolve(
      this.stored
        .filter((submission) => submission.status === status)
        .map((submission) => ({ ...submission, authorId: 'ana' })),
    );
  }

  countPendingOf(ownerId: string) {
    const waiting = this.stored.filter(
      ({ status, templateId }) => status === 'pending' && templateId?.startsWith(ownerId),
    );
    return Promise.resolve(waiting.length);
  }

  insert(submission: TemplateSubmission) {
    // O mais recente primeiro, como no banco.
    this.stored.unshift(submission);
    return Promise.resolve();
  }

  lock(submissionId: string) {
    return Promise.resolve(this.stored.find(({ id }) => id === submissionId) ?? null);
  }

  setStatus(submissionId: string, status: TemplateSubmission['status'], reason: string | null) {
    this.stored = this.stored.map((submission) =>
      submission.id === submissionId ? { ...submission, status, reason } : submission,
    );
    return Promise.resolve();
  }

  names() {
    return Promise.resolve(new Map(this.stored.map(({ id, name }) => [id, name])));
  }

  releaseApprovedOf(ownerId: string) {
    this.released.push(ownerId);
    return Promise.resolve();
  }
}

/** Só a leitura que o compartilhamento faz dos templates. */
export const templatesOf = (
  ownerId: string,
  owned: Map<string, MomentTemplate>,
): Pick<MomentTemplateRepository, 'find' | 'lockOwner'> => ({
  find: (templateId, userId) =>
    Promise.resolve(userId === ownerId ? (owned.get(templateId) ?? null) : null),
  lockOwner: () => Promise.resolve(),
});
