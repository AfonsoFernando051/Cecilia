import { fireEvent, screen } from '@testing-library/react-native';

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

const turnOn = (label: string) => fireEvent(screen.getByLabelText(label), 'valueChange', true);

/** Preenche o formulário de aprovação: sem prazo, com a exibição confirmada. */
export async function fillAuthorization(change: Partial<Authorization> = {}) {
  const found = { ...AUTHORIZATION, ...change };
  await fireEvent.changeText(screen.getByLabelText('Quem autorizou'), found.grantor);
  await fireEvent.changeText(screen.getByLabelText('Evidência da autorização'), found.evidence);
  await fireEvent.changeText(screen.getByLabelText('Atribuição exigida'), found.attribution);
  await fireEvent.changeText(screen.getByLabelText('Território'), found.territory);
  await turnOn('Sem prazo definido');
  await turnOn('A autorização cobre a exibição da letra e da cifra');
  if (found.transposition) await turnOn('Transposição: usar a música em outro tom');
  if (found.offline) await turnOn('Cópia offline no aparelho');
}
