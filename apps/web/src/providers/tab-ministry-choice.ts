import type { MinistryChoice } from '@missa/app-core';

const KEY = '@app:ministry:v1';

/**
 * O ministério em uso nesta aba. Só o identificador, que o servidor confere em cada pedido. Sem
 * armazenamento, a escolha vale até recarregar a página.
 */
export const tabMinistryChoice: MinistryChoice = {
  read() {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  write(ministryId) {
    try {
      if (ministryId === null) sessionStorage.removeItem(KEY);
      else sessionStorage.setItem(KEY, ministryId);
    } catch {
      // Ver acima.
    }
  },
};
