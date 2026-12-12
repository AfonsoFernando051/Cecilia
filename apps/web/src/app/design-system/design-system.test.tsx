import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

  it('shows the tuner readings, each action in words and not only in colour', () => {
    render(<DesignSystem />);
    const tuner = within(screen.getByRole('region', { name: 'Afinador' }));

    for (const [note, deviation, action] of [
      ['A2', '+2 cents', 'Afinado'],
      ['E2', '−32 cents', 'Aperte a corda'],
      ['D3', '+18 cents', 'Afrouxe a corda'],
    ] as const) {
      expect(tuner.getByText(note, { exact: true })).toBeTruthy();
      expect(tuner.getByText(deviation)).toBeTruthy();
      expect(tuner.getByText(action)).toBeTruthy();
    }
    expect(tuner.getByText('Sem som')).toBeTruthy();
    expect(tuner.getByText('Toque uma corda')).toBeTruthy();
  });
});
