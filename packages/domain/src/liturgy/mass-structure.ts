import { LITURGICAL_MOMENTS, type LiturgicalDay, type LiturgicalMoment } from './types';

/**
 * Momentos do modelo editável de missa. Condições vêm do dado do dia litúrgico
 * (BR08 / ADR-005); dia desconhecido mantém o momento para o coordenador decidir.
 */
export function massMoments(day: LiturgicalDay | null): LiturgicalMoment[] {
  return LITURGICAL_MOMENTS.filter((moment) => moment !== 'gloria' || day === null || day.gloria);
}
