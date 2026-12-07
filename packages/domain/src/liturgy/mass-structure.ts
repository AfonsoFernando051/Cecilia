import { LITURGICAL_MOMENTS, type LiturgicalDay, type LiturgicalMoment } from './types';

/**
 * Momentos do modelo editável de missa. Condições vêm do dado do dia litúrgico
 * (BR08 / ADR-005); dia desconhecido mantém o momento para o coordenador decidir. Como o
 * horário não é considerado, vale também o Glória da Missa da noite.
 */
export function massMoments(day: LiturgicalDay | null): LiturgicalMoment[] {
  const gloria = day === null || day.gloria || day.evening?.gloria === true;
  return LITURGICAL_MOMENTS.filter((moment) => moment !== 'gloria' || gloria);
}
