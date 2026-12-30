import { supportPix } from '@missa/app-core';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SupportScreen } from './support-screen';

describe('SupportScreen (BR79)', () => {
  it('asks for a voluntary contribution, with the QR Code and who receives it', async () => {
    await renderApp(<SupportScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Apoiar o Cecília' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'QR Code do Pix do Cecília' })).toBeTruthy();
    expect(screen.getByText(supportPix.key)).toBeTruthy();
    expect(screen.getByText(supportPix.receiver)).toBeTruthy();
    expect(screen.getByText(/nada muda na sua conta/)).toBeTruthy();
  });

  it('draws the code on its own white background, readable in the dark theme too', async () => {
    await renderApp(<SupportScreen />);

    const code = await screen.findByRole('img', { name: 'QR Code do Pix do Cecília' });
    expect(code.querySelector('rect')?.getAttribute('fill')).toBe('#fff');
    expect(code.querySelector('path')?.getAttribute('fill')).toBe('#000');
  });

  it('copies the Pix code, for who is on the phone that pays', async () => {
    const user = userEvent.setup();
    await renderApp(<SupportScreen />);

    await user.click(await screen.findByRole('button', { name: 'Copiar código Pix' }));

    expect(await navigator.clipboard.readText()).toBe(supportPix.code);
    expect((await screen.findByRole('status')).textContent).toContain('Código Pix copiado.');
  });

  it('points to the key when the browser refuses to copy', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error());
    await renderApp(<SupportScreen />);

    await user.click(await screen.findByRole('button', { name: 'Copiar código Pix' }));

    expect((await screen.findByRole('status')).textContent).toContain('use a chave Pix');
  });
});
