import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { CapoCalculator } from './capo-calculator';

const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
it('keeps the sound fixed when choosing a shape or fret', () => {
  render(<CapoCalculator />);
  choose('Formas que quero tocar', 'G');
  expect(screen.getByDisplayValue('7ª casa')).toBeTruthy();
  choose('Casa do capotraste', '0');
  expect(screen.getByDisplayValue('Sem capotraste')).toBeTruthy();
  choose('Casa do capotraste', '12');
  expect(screen.getByRole('status').textContent).toContain('oitava');
  expect(screen.getAllByDisplayValue('D')).toHaveLength(2);
});
it('offers minor shapes and applies an open chord suggestion', () => {
  render(<CapoCalculator />);
  choose('Tom que soa', 'Bm');
  expect(screen.getByDisplayValue('Am')).toBeTruthy();
  choose('Casa do capotraste', '1');
  fireEvent.click(screen.getByRole('button', { name: /2ª casa.*Am/ }));
  expect(screen.getByDisplayValue('Am')).toBeTruthy();
  expect(screen.getByDisplayValue('Bm')).toBeTruthy();
});
