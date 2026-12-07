'use client';

import { isApiError, type ApiError } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useDownloads } from '../downloads/downloads';
import { useApi } from '../platform/services';
import { switchAccount } from './switch-account';

function describeRefusal(error: ApiError): string {
  if (error.message === 'invalid_password') return 'Senha incorreta.';
  if (error.message === 'last_administrator') {
    return 'Você é a única pessoa que administra um ministério com outros membros, contando quem pediu exclusão e ainda pode voltar. Passe a administração a alguém antes de excluir a conta.';
  }
  if (error.kind === 'rate_limited') return 'Muitas tentativas. Aguarde alguns minutos.';
  return 'Não foi possível pedir a exclusão. Verifique a conexão e tente de novo.';
}

interface DeleteAccountOptions {
  /**
   * Como a plataforma tira a conta da tela, quando não basta voltar à entrada. Quem o informa
   * descarta tudo o que está em memória (na web, abrindo um documento novo).
   */
  readonly leave?: () => void | Promise<void>;
}

/**
 * Pedir a exclusão da conta (ADR-022). Só depois de o servidor aceitar, apaga os downloads
 * dela e a tira da tela; uma recusa não mexe em nada do aparelho.
 */
export function useDeleteAccount({ leave }: DeleteAccountOptions = {}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const downloads = useDownloads();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Até quando entrar de novo desfaz o pedido; `null` se ele não foi aceito. */
  const requestDeletion = async (password?: string): Promise<string | null> => {
    setPending(true);
    setError(null);
    try {
      const { purgeAfter } = await api.session.requestAccountDeletion(password);
      // O pedido já foi aceito: uma falha ao apagar não pode prender a pessoa na tela.
      await downloads.clearAll().catch(() => undefined);
      if (leave) await leave();
      else switchAccount(queryClient, null);
      // Continua pendente: a tela está saindo e o pedido não se repete.
      return purgeAfter;
    } catch (caught) {
      setPending(false);
      if (!isApiError(caught)) throw caught;
      setError(describeRefusal(caught));
      return null;
    }
  };

  return { requestDeletion, pending, error };
}
