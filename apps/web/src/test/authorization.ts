import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';

export interface Authorization {
  readonly grantor: string;
  readonly evidence: string;
  readonly attribution: string;
  readonly territory: string;
  readonly transposition: boolean;
  readonly offline: boolean;
}

export const AUTHORIZATION: Authorization = {
  grantor: 'Autor fictício, titular da obra',
  evidence: 'Arquivo 12',
  attribution: 'Letra e música de Autor fictício.',
  territory: 'BR',
  transposition: false,
  offline: true,
};

/** Preenche o formulário de aprovação: sem prazo, com a exibição confirmada. */
export async function fillAuthorization(user: UserEvent, change: Partial<Authorization> = {}) {
  const found = { ...AUTHORIZATION, ...change };
  await user.type(screen.getByLabelText('Quem autorizou'), found.grantor);
  await user.type(screen.getByLabelText('Evidência da autorização'), found.evidence);
  await user.type(screen.getByLabelText('Atribuição exigida'), found.attribution);
  await user.type(screen.getByLabelText('Território'), found.territory);
  await user.click(screen.getByRole('checkbox', { name: 'Sem prazo definido' }));
  await user.click(screen.getByRole('checkbox', { name: /exibição da letra e da cifra/ }));
  if (found.transposition) {
    await user.click(screen.getByRole('checkbox', { name: /Transposição/ }));
  }
  if (found.offline) await user.click(screen.getByRole('checkbox', { name: /Cópia offline/ }));
}
