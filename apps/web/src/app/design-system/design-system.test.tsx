import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DesignSystem } from './design-system';

afterEach(cleanup);

describe('DesignSystem', () => {
  it('transposes the preview without altering the lyrics', () => {
    render(<DesignSystem />);
    fireEvent.change(screen.getByLabelText('Tom da prévia'), { target: { value: 'D' } });
    expect(screen.getByText('D/A')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'D/A, A manhã abre caminho' })).toBeTruthy();
  });

  it('closes the dialog on Escape and restores focus to its trigger', async () => {
    const user = userEvent.setup();
    render(<DesignSystem />);
    const trigger = screen.getByRole('button', { name: 'Ver detalhes' });
    await user.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Sobre esta prévia' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
