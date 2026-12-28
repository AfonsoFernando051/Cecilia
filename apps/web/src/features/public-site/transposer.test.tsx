import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Transposer } from './transposer';

afterEach(() => {
  vi.unstubAllGlobals();
});
it('transposes locally, copies the result and clears the sheet', async () => {
  const writeText = vi.fn();
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  render(<Transposer />);
  const input = screen.getByLabelText('Cifra original');
  fireEvent.change(input, { target: { value: 'C/E' } });
  fireEvent.click(screen.getByRole('button', { name: 'Subir um semitom' }));
  expect(screen.getByDisplayValue('C#/F')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Acidentes'), { target: { value: 'flats' } });
  expect(screen.getByDisplayValue('Db/F')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Copiar resultado' }));
  expect(await screen.findByText('Cifra copiada.')).toBeTruthy();
  expect(writeText).toHaveBeenCalledWith('Db/F');
  fireEvent.click(screen.getByRole('button', { name: 'Voltar ao original' }));
  expect(screen.getAllByDisplayValue('C/E')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
  expect(screen.getByRole('button', { name: 'Copiar resultado' }).hasAttribute('disabled')).toBe(
    true,
  );
});
it('warns for plain text and selects the result if copying fails', async () => {
  vi.stubGlobal('navigator', {});
  render(<Transposer />);
  const input = screen.getByLabelText('Cifra original');
  fireEvent.change(input, { target: { value: 'Texto sem cifra' } });
  expect(screen.getByText(/Nenhum acorde/)).toBeTruthy();
  fireEvent.change(input, { target: { value: '[D]Texto' } });
  fireEvent.click(screen.getByRole('button', { name: 'Descer um semitom' }));
  fireEvent.click(screen.getByRole('button', { name: 'Copiar resultado' }));
  expect(await screen.findByText(/Copie manualmente/)).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByDisplayValue('[C#]Texto'));
});
