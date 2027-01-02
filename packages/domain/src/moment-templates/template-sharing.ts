import { momentKey } from '../setlists/moments';
import type { MomentTemplateContent } from './moment-template';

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

/** Da versão pública para a atualização em análise. */
export interface TemplateChanges {
  /** O texto anterior, só quando mudou. */
  readonly name: string | null;
  readonly description: string | null;
  readonly added: readonly string[];
  readonly removed: readonly string[];
  /** Os momentos que ficaram mudaram de ordem entre si. */
  readonly reordered: boolean;
}

export function templateChanges(
  before: MomentTemplateContent,
  after: MomentTemplateContent,
): TemplateChanges {
  const keysOf = ({ moments }: MomentTemplateContent) => moments.map(momentKey);
  const [old, current] = [keysOf(before), keysOf(after)];
  const keptBefore = old.filter((key) => current.includes(key));
  const keptAfter = current.filter((key) => old.includes(key));
  return {
    name: before.name === after.name ? null : before.name,
    description: before.description === after.description ? null : before.description,
    added: after.moments.filter((moment) => !old.includes(momentKey(moment))),
    removed: before.moments.filter((moment) => !current.includes(momentKey(moment))),
    reordered: keptBefore.some((key, index) => key !== keptAfter[index]),
  };
}

/** O mesmo texto e os mesmos momentos, na mesma ordem. */
export const isSameTemplate = (a: MomentTemplateContent, b: MomentTemplateContent): boolean =>
  a.name === b.name &&
  a.description === b.description &&
  a.moments.length === b.moments.length &&
  a.moments.every((moment, index) => moment === b.moments[index]);
