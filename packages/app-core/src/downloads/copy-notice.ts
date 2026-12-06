/** Uma cópia apagada do aparelho porque o servidor retirou o acesso ou o conteúdo (BR12). */
export interface CopyNotice {
  readonly eventId: string;
  readonly eventTitle: string;
  readonly reason: 'access_revoked' | 'content_withdrawn';
}

export function describeCopyNotice({ eventTitle, reason }: CopyNotice): string {
  return reason === 'access_revoked'
    ? `Seu acesso a "${eventTitle}" foi retirado. A cópia foi apagada deste aparelho.`
    : `Uma música de "${eventTitle}" foi retirada. A cópia foi apagada deste aparelho; baixe de novo para ter o repertório sem ela.`;
}
