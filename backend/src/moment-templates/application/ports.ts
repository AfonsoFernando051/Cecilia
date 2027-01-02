import type { MomentTemplate, PublicMomentTemplate, TemplateSubmissionStatus } from '@missa/domain';

export interface MomentTemplateRepository {
  /** Os da conta, do mais recente para o mais antigo. */
  listOf(ownerId: string): Promise<MomentTemplate[]>;
  /** Serializa as criações da conta até o fim da transação, para o limite valer. */
  lockOwner(ownerId: string): Promise<void>;
  count(ownerId: string): Promise<number>;
  /** `null` se não existe ou é de outra conta: as duas respostas são iguais para quem pede. */
  find(templateId: string, ownerId: string, lock?: 'write'): Promise<MomentTemplate | null>;
  insert(template: MomentTemplate, ownerId: string): Promise<void>;
  replace(template: MomentTemplate): Promise<void>;
  delete(templateId: string): Promise<void>;
  /** Na eliminação da conta (ADR-022). */
  deleteAllOf(ownerId: string): Promise<void>;
}

/** Uma cópia enviada para todos (BR78). */
export interface TemplateSubmission extends PublicMomentTemplate {
  /** `null`: a conta do autor foi excluída e só a cópia aprovada ficou (ADR-022). */
  readonly templateId: string | null;
  readonly status: TemplateSubmissionStatus;
  /** Por que a moderação recusou ou tirou do ar. */
  readonly reason: string | null;
  readonly submittedAt: string;
}

/** Para a moderação, com a conta que enviou. */
export interface AuthoredSubmission extends TemplateSubmission {
  readonly authorId: string | null;
}

export interface TemplateSubmissionRepository {
  /** Os envios de cada template, do mais recente ao mais antigo. */
  ofTemplates(templateIds: readonly string[]): Promise<TemplateSubmission[]>;
  /** Os que estão no estado pedido: os aprovados por nome, os demais por ordem de chegada. */
  withStatus(status: 'pending' | 'approved'): Promise<AuthoredSubmission[]>;
  countPendingOf(ownerId: string): Promise<number>;
  insert(submission: TemplateSubmission): Promise<void>;
  /** Trava o template de origem antes do envio: a mesma ordem de quem edita ou exclui. */
  lock(submissionId: string): Promise<TemplateSubmission | null>;
  setStatus(
    submissionId: string,
    status: TemplateSubmissionStatus,
    reason: string | null,
  ): Promise<void>;
  /** O nome de cada envio que ainda existe. */
  names(submissionIds: readonly string[]): Promise<Map<string, string>>;
  /** Solta do autor as cópias aprovadas, para ficarem quando os templates dele saírem. */
  releaseApprovedOf(ownerId: string): Promise<void>;
}
