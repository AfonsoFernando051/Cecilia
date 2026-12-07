import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DeleteAccountInfo } from './delete-account-info';

describe('DeleteAccountInfo (public page required by the stores)', () => {
  it('tells how to ask, what is erased and what stays', () => {
    render(<DeleteAccountInfo requested={false} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Excluir sua conta' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Entrar para pedir a exclusão' })).toBeTruthy();
    const text = document.body.textContent ?? '';
    expect(text).toMatch(/Perfil/);
    expect(text).toMatch(/15 dias/);
    expect(text).toMatch(/sem o seu nome/);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('tells who enters only with Google how to ask from the web', () => {
    render(<DeleteAccountInfo requested={false} />);

    expect(document.body.textContent).toMatch(/só com o Google.*Esqueci a senha/);
    expect(screen.getByRole('link', { name: 'Esqueci a senha' })).toHaveProperty(
      'pathname',
      '/recover',
    );
  });

  it('promises no more than the system does', () => {
    render(<DeleteAccountInfo requested={false} />);

    const text = document.body.textContent ?? '';
    expect(text).toMatch(/sessão ainda estiver aberta/);
    expect(text).toMatch(/enquanto a música estiver publicada e por mais 5 anos/);
  });

  it('confirms a request that was just made', () => {
    render(<DeleteAccountInfo requested />);

    expect(screen.getByRole('status').textContent).toMatch(/Pedido registrado/);
  });
});
