import type { TemplateSharing } from '@missa/domain';
import type { Messages } from '@missa/i18n';

export interface TemplateSharingView {
  readonly status: string;
  /** O que a moderação escreveu ao recusar ou retirar. */
  readonly reason: string | null;
  /** O rótulo do envio; `null` enquanto há um em análise. */
  readonly send: string | null;
  readonly canCancel: boolean;
  readonly canStop: boolean;
}

/** Como o template está para os outros, para quem o criou (BR78). `null`: o servidor não informa. */
export function describeTemplateSharing(
  sharing: TemplateSharing | undefined,
  t: Messages,
): TemplateSharingView | null {
  if (!sharing) return null;
  const { published, review, reason } = sharing;
  const texts = t.momentTemplates.sharing;
  const waiting = review === 'pending';
  const send = published ? texts.update : texts.share;
  return {
    status: texts.status[statusOf(sharing)],
    reason: reason === null ? null : texts.reason(reason),
    send: waiting ? null : send,
    canCancel: waiting,
    canStop: published,
  };
}

function statusOf({ published, review }: TemplateSharing) {
  if (published) {
    if (review === 'pending') return 'published-pending';
    return review === 'rejected' ? 'published-rejected' : 'published';
  }
  return review === 'none' ? 'private' : review;
}
