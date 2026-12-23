import type { Messages } from '@missa/i18n';
/** Uma cópia apagada do aparelho porque o servidor retirou o acesso ou o conteúdo (BR12). */
export interface CopyNotice {
  /** Na cópia de uma playlist, o id dela. */
  readonly eventId: string;
  readonly eventTitle: string;
  readonly reason: 'access_revoked' | 'content_withdrawn';
  /** Ausente nos avisos de repertório de evento. A playlist excluída usa `access_revoked`. */
  readonly kind?: 'event' | 'playlist';
}

export function describeCopyNotice({ eventTitle, reason, kind }: CopyNotice, t: Messages): string {
  if (kind === 'playlist') return t.downloads.playlistDeletedNotice(eventTitle);
  return reason === 'access_revoked'
    ? t.downloads.accessRevokedNotice(eventTitle)
    : t.downloads.contentWithdrawnNotice(eventTitle);
}
