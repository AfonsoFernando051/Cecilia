import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LiturgicalDaySummary } from './liturgical-day';

const day = {
  date: '2026-12-06',
  region: 'BR',
  celebration: 'Celebração de exemplo',
  season: 'advent',
  color: 'purple',
  gloria: false,
  source: { name: 'Dados fictícios', version: 'mock-1', isMock: true, reviewed: false },
} as const;

describe('LiturgicalDaySummary', () => {
  it('names the season and the liturgical color in correct Portuguese', () => {
    render(<LiturgicalDaySummary day={day} />);

    expect(screen.getByText(/Advento · Cor litúrgica: roxo/)).toBeTruthy();
    expect(screen.getByText('Calendário fictício')).toBeTruthy();
  });

  it('says that a computed calendar was not reviewed, and what may move (ADR-023)', () => {
    const computed = {
      ...day,
      source: { name: 'Calendário', version: 'calculo-1', isMock: false, reviewed: false },
      notice: 'Onde a Epifania não é dia santo de guarda, passa para domingo.',
    };

    render(<LiturgicalDaySummary day={computed} />);

    expect(screen.getByText(/Calculado e ainda não revisado/)).toBeTruthy();
    // O detalhe fica guardado: abre-se quem quiser saber por quê.
    const why = screen.getByText(/Não inclui datas nem transferências/).closest('details');
    expect(why?.open).toBe(false);
    expect(screen.getByText(/passa para domingo/)).toBeTruthy();
    expect(screen.queryByText('Calendário fictício')).toBeNull();
  });

  it('says there is no data instead of inventing it', () => {
    render(<LiturgicalDaySummary day={null} />);

    expect(screen.getByText(/Sem dados litúrgicos/)).toBeTruthy();
  });
});
