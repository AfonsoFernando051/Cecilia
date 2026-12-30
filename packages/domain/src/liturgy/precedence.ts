import type { LiturgicalColorName } from './types';

/** Posição na Tabela dos Dias Litúrgicos (Normas Universais, n. 59): menor passa à frente. */
export type Precedence = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9 | 13;

export interface Celebration {
  readonly name: string;
  /** Código fixo da celebração. Não muda depois de publicado: as músicas se ligam a ele. */
  readonly id?: string;
  /** Se as leituras mudam com o ano A, B ou C. */
  readonly byCycle?: boolean;
  readonly precedence: Precedence;
  readonly color: LiturgicalColorName;
  /** Se o Glória é cantado ou rezado (IGMR 53). */
  readonly gloria: boolean;
  /** Entre solenidades do mesmo dia, a do Senhor vem antes, depois a de Maria. */
  readonly of?: 'lord' | 'mary';
  /** Solenidades começam na tarde da véspera (n. 3); domingos também, sem esta marca. */
  readonly solemnity?: boolean;
}

const orderOf = ({ of }: Celebration) => (of === 'lord' ? 0 : of === 'mary' ? 1 : 2);

export const byPrecedence = (a: Celebration, b: Celebration): number =>
  a.precedence - b.precedence || orderOf(a) - orderOf(b);
