import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderRealApp } from '../../test/render-real-app';
import { InvitationShare } from './invitation-share';

describe('sharing a ministry invitation', () => {
  it('copies the complete link, including its code', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    renderRealApp(<InvitationShare code="copy-this-invite" ministryName="Coro" />);

    await user.click(screen.getByRole('button', { name: 'Copiar link do convite' }));

    expect(write).toHaveBeenCalledWith(`${window.location.origin}/invite#code=copy-this-invite`);
    expect(await screen.findByText('Link copiado.')).toBeTruthy();
  });

  it('copies the message that explains the invitation, with the link', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    renderRealApp(<InvitationShare code="copy-this-invite" ministryName="Coro" />);

    await user.click(screen.getByRole('button', { name: 'Copiar mensagem' }));

    const copied = write.mock.calls.at(-1)?.[0];
    expect(copied).toContain('Convido você para entrar no ministério “Coro”.');
    expect(copied).toContain(`${window.location.origin}/invite#code=copy-this-invite`);
    expect(await screen.findByText('Mensagem copiada.')).toBeTruthy();
  });
});
