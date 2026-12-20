import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { AuthFrame } from './auth-frame';

describe('AuthFrame', () => {
  const render = (ui: Parameters<typeof renderApp>[0]) => renderApp(ui, { userId: null });

  it('shows the app icon, Saint Cecilia at the organ, beside the name of the product', async () => {
    await render(<AuthFrame title="Entrar">conteúdo</AuthFrame>);

    const icon = screen.getByRole('img', { name: 'Ícone do Cecília: Santa Cecília ao órgão' });
    expect(icon.getAttribute('src')).toBe('/brand/cecilia-medalhao.webp');
    expect(screen.getByText('Do ensaio ao altar, o repertório do seu ministério.')).toBeTruthy();
  });

  it('tells what the app does while the person signs in', async () => {
    await render(<AuthFrame title="Entrar">conteúdo</AuthFrame>);

    const list = screen.getByRole('list', { name: 'O que o Cecília faz' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  });

  it('keeps the title of the screen as the only main heading, above the form', async () => {
    await render(<AuthFrame title="Recuperar senha">formulário</AuthFrame>);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Recuperar senha');
    expect(screen.getByText('formulário')).toBeTruthy();
  });
});
