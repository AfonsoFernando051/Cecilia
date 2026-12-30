import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ActionMenu, ActionMenuItem, shiftIntoView } from './action-menu';

const renderMenu = (onRemove = vi.fn()) => {
  render(
    <>
      <ActionMenu label="Mais ações de Hino">
        <ActionMenuItem onSelect={() => undefined}>Subir</ActionMenuItem>
        <ActionMenuItem onSelect={onRemove} aria-label="Remover Hino">
          Remover
        </ActionMenuItem>
      </ActionMenu>
      <button type="button">Fora</button>
    </>,
  );
  return onRemove;
};

const trigger = () => screen.getByRole('button', { name: 'Mais ações de Hino' });

describe('ActionMenu', () => {
  it('keeps the actions hidden until the trigger is pressed', () => {
    renderMenu();

    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('button', { name: 'Subir' })).toBeNull();

    fireEvent.click(trigger());

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Subir' }));
  });

  it('runs the chosen action, closes and returns the focus to the trigger', () => {
    const onRemove = renderMenu();

    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole('button', { name: 'Remover Hino' }));

    expect(onRemove).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Remover Hino' })).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes with Escape and with a click outside', () => {
    renderMenu();

    fireEvent.click(trigger());
    fireEvent.keyDown(screen.getByRole('button', { name: 'Subir' }), { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Subir' })).toBeNull();
    expect(document.activeElement).toBe(trigger());

    fireEvent.click(trigger());
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Fora' }));
    expect(screen.queryByRole('button', { name: 'Subir' })).toBeNull();
  });
});

describe('shiftIntoView', () => {
  it.each([
    ['fits', 100, 200, 390, 0],
    ['passes the left edge', -75, 260, 390, 83],
    ['passes the right edge', 200, 260, 390, -78],
    ['is wider than the screen', -20, 400, 390, 28],
  ])('keeps the panel on the screen when it %s', (_case, left, width, screenWidth, shift) => {
    expect(shiftIntoView(left, width, screenWidth)).toBe(shift);
  });
});
