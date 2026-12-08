import { linkFieldErrors, providerOfLinkError } from '../catalog/link-messages';
import { isApiError } from '@missa/api-client';

export interface ErrorDescription {
  readonly kind: 'offline' | 'forbidden' | 'error';
  readonly title: string;
  readonly message: string;
}

const GENERIC: ErrorDescription = {
  kind: 'error',
  title: 'Algo deu errado',
  message: 'Não foi possível concluir agora. Tente de novo em instantes.',
};

/** Traduz erros da API em mensagens de interface (pt-BR). */
export function describeError(error: unknown): ErrorDescription {
  if (!isApiError(error)) return GENERIC;
  switch (error.kind) {
    case 'network':
      return {
        kind: 'offline',
        title: 'Sem conexão',
        message:
          'Verifique a internet e tente de novo. Repertórios baixados continuam disponíveis.',
      };
    case 'forbidden':
      return {
        kind: 'forbidden',
        title: 'Sem permissão',
        message: 'Seu papel neste ministério não permite esta ação. Fale com a coordenação.',
      };
    case 'unauthorized':
      return {
        kind: 'error',
        title: 'Sessão encerrada',
        message: 'Entre novamente para continuar.',
      };
    case 'not_found':
      return {
        kind: 'error',
        title: 'Não encontrado',
        message: 'O conteúdo não existe ou foi retirado.',
      };
    case 'conflict':
      return {
        kind: 'error',
        title: 'Os dados mudaram',
        message:
          'Outra pessoa alterou este conteúdo ou a regra não permite a mudança. Recarregue e tente de novo.',
      };
    case 'validation':
      if (error.message === 'invalid-youtube-link' || error.message === 'invalid-spotify-link') {
        return {
          kind: 'error',
          title: 'Link não aceito',
          message: linkFieldErrors[providerOfLinkError[error.message]],
        };
      }
      if (error.message === 'transposition-not-allowed') {
        return {
          kind: 'error',
          title: 'Tom não permitido',
          message: 'A autorização desta música não permite mudar o tom.',
        };
      }
      return {
        kind: 'error',
        title: 'Confira os dados',
        message: 'Há campos obrigatórios vazios ou inválidos.',
      };
    case 'rate_limited':
      return {
        kind: 'error',
        title: 'Muitas tentativas',
        message: 'Aguarde alguns minutos antes de tentar de novo.',
      };
    case 'unavailable':
      return {
        kind: 'error',
        title: 'Ainda não disponível',
        message: 'Este recurso ainda não está ligado à API.',
      };
    case 'server':
      return GENERIC;
  }
}
