import type { DownloadFailure } from '@missa/sync';

const MESSAGES: Readonly<Record<DownloadFailure, string>> = {
  network: 'Sem conexão para baixar.',
  integrity: 'O arquivo chegou incompleto e foi descartado.',
  storage: 'Não foi possível gravar no aparelho (espaço ou permissão).',
  access_revoked: 'Seu acesso a este repertório foi retirado.',
  content_withdrawn:
    'Uma música deste repertório foi retirada e a cópia foi apagada. Baixe de novo para ter a versão atual.',
};

export const describeDownloadFailure = (reason: DownloadFailure): string => MESSAGES[reason];
