/** Envios em análise ao mesmo tempo, por conta (BR78). */
export const PENDING_TEMPLATES_MAX = 5;

/**
 * Uma cópia do template enviada para todos usarem. `replaced` é a aprovada que deu lugar a outra;
 * `cancelled` e `withdrawn` são escolhas do autor, e `taken-down`, da moderação.
 */
export type TemplateSubmissionStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled' | 'withdrawn' | 'replaced' | 'taken-down';

/** O que o autor vê do compartilhamento. */
export interface TemplateSharing {
  /** Há uma cópia disponível para todos, mesmo com outra em análise ou recusada. */
  readonly published: boolean;
  readonly review: 'none' | 'pending' | 'rejected' | 'taken-down';
  /** Por que a moderação recusou ou tirou do ar. */
  readonly reason: string | null;
}

interface Submission {
  readonly status: TemplateSubmissionStatus;
  readonly reason: string | null;
}

/** Os envios do template, do mais recente ao mais antigo. */
export function describeSharing(submissions: readonly Submission[]): TemplateSharing {
  const published = submissions.some(({ status }) => status === 'approved');
  const [latest] = submissions;
  switch (latest?.status) {
    case 'pending':
    case 'rejected':
    case 'taken-down':
      return { published, review: latest.status, reason: latest.reason };
    default:
      return { published, review: 'none', reason: null };
  }
}
