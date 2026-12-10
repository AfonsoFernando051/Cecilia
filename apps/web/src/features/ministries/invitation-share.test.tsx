import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderRealApp } from '../../test/render-real-app';
import { InvitationShare } from './invitation-share';

describe('sharing a ministry invitation', () => {
  it('copies the complete link, including its code', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText');
    renderRealApp(<InvitationShare code="copy-this-invite" />);

    await user.click(screen.getByRole('button', { name: 'Copiar link do convite' }));

    expect(write).toHaveBeenCalledWith(`${window.location.origin}/invite#code=copy-this-invite`);
    expect(await screen.findByText('Link copiado.')).toBeTruthy();
  });
});
