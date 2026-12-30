import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import NotFound from './not-found';

it('says the address does not exist and leads back to the app', () => {
  render(<NotFound />);

  expect(screen.getByRole('heading', { level: 1, name: 'Tela não encontrada' })).toBeTruthy();
  expect(screen.getByText('O endereço que você abriu não existe no app.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Ir para o início' }).getAttribute('href')).toBe('/');
});
