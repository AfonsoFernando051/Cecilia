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
  source: { name: 'Dados fictícios', version: 'mock-1', isMock: true },
} as const;

describe('LiturgicalDaySummary', () => {
  it('names the season and the liturgical color in correct Portuguese', () => {
    render(<LiturgicalDaySummary day={day} />);

    expect(screen.getByText(/Advento · Cor litúrgica: roxo/)).toBeTruthy();
    expect(screen.getByText('Calendário fictício')).toBeTruthy();
  });

  it('says there is no data instead of inventing it', () => {
    render(<LiturgicalDaySummary day={null} />);

    expect(screen.getByText(/Sem dados litúrgicos/)).toBeTruthy();
  });
});
