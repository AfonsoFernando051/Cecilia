/**
 * O que o Brasil celebra diferente do Calendário Romano Geral (cânon 1246 § 2 e legislação
 * complementar da CNBB). Epifania e Ascensão são do Próprio do Tempo, em `proper-of-time.ts`.
 * Calendários de diocese, padroeiros e festas próprias de santos ainda não entram.
 */
import { addDays, sundayFrom, weekday } from './calendar-date';
import { solemnity, type FixedCelebration } from './sanctoral';

export const BRAZILIAN_CELEBRATIONS: readonly FixedCelebration[] = [
  {
    ...solemnity(
      '10-12',
      'our-lady-aparecida',
      'Nossa Senhora da Conceição Aparecida, Padroeira do Brasil',
      'white',
      'mary',
    ),
    // Solenidade própria vem depois das do calendário geral (n. 59).
    precedence: 4,
  },
];

/** A data no Brasil de uma celebração de data fixa: três solenidades passam para o domingo. */
export function brazilianDate({ id }: FixedCelebration, date: string): string {
  switch (id) {
    // O domingo de 28 de junho a 4 de julho.
    case 'peter-and-paul':
      return sundayFrom(addDays(date, -1));
    case 'assumption':
      return sundayFrom(date);
    // O domingo 2 de novembro é dos Fiéis Defuntos: nesse ano, Todos os Santos fica no dia 1º.
    case 'all-saints':
      return weekday(date) === 6 ? date : sundayFrom(date);
    default:
      return date;
  }
}
