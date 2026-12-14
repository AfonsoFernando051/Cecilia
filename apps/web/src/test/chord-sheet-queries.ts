import { screen, within } from '@testing-library/react';

/** Consultas só dentro da cifra: o nome do acorde também aparece nos desenhos acima dela. */
export function inChordSheet() {
  const sheet = document.querySelector<HTMLElement>('.chord-sheet');
  if (!sheet) throw new Error('cifra não encontrada');
  return within(sheet);
}

export const chordDiagramsRegion = () =>
  screen.queryByRole('region', { name: 'Acordes da música' });
