import type { LiturgicalDay } from '@missa/domain';

/**
 * Calendário FICTÍCIO para demonstrar a interface. Não é fonte litúrgica:
 * a fonte autorizada ainda não foi escolhida (ADR-005).
 */
const source = {
  name: 'Dados fictícios da demonstração',
  version: 'mock-2026.1',
  isMock: true,
  reviewed: false,
} as const;

const day = (
  date: string,
  celebration: string,
  season: LiturgicalDay['season'],
  color: LiturgicalDay['color'],
  gloria: boolean,
): LiturgicalDay => ({ date, region: 'BR', celebration, season, color, gloria, source });

export const liturgyFixtures: readonly LiturgicalDay[] = [
  day('2026-11-29', 'Domingo de exemplo do Advento I', 'advent', 'purple', false),
  day('2026-12-03', 'Dia de semana de exemplo do Advento', 'advent', 'purple', false),
  day('2026-12-06', 'Domingo de exemplo do Advento II', 'advent', 'purple', false),
  day('2026-12-08', 'Solenidade de exemplo', 'advent', 'white', true),
  day('2026-12-12', 'Memória de exemplo', 'advent', 'white', false),
  day('2026-12-13', 'Domingo de exemplo do Advento III', 'advent', 'rose', false),
  day('2026-12-20', 'Domingo de exemplo do Advento IV', 'advent', 'purple', false),
  day('2026-12-25', 'Celebração de exemplo do Natal', 'christmas', 'white', true),
  day('2026-12-27', 'Domingo de exemplo do Natal', 'christmas', 'white', true),
];
