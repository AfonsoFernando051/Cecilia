import type { Messages } from '@missa/i18n';
/** Uma cópia apagada do aparelho porque o servidor retirou o acesso ou o conteúdo (BR12). */
export interface CopyNotice {
  readonly eventId: string;
  readonly eventTitle: string;
  readonly reason: 'access_revoked' | 'content_withdrawn';
}

export function describeCopyNotice({ eventTitle, reason }: CopyNotice, t: Messages): string {
  return reason === 'access_revoked'
    ? t.downloads.accessRevokedNotice(eventTitle)
    : t.downloads.contentWithdrawnNotice(eventTitle);
}
