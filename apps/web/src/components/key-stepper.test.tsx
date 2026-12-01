import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { KeyStepper } from './key-stepper';

const container = () => {
  const element = screen.getByLabelText('Tom').closest('[data-changed]');
  if (!(element instanceof HTMLElement)) throw new Error('stepper não encontrado');
  return element;
};

const renderStepper = (value: string, originalKey = 'G', onChange = vi.fn()) => {
  render(<KeyStepper label="Tom" value={value} originalKey={originalKey} onChange={onChange} />);
  return onChange;
};

describe('KeyStepper', () => {
  it('offers the twelve keys of the same mode', () => {
    renderStepper('F#m', 'F#m');

    const options = within(container())
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(options).toHaveLength(12);
    expect(options).toContain('F#m');
    expect(options).not.toContain('G');
  });

  it('steps one semitone and allows choosing a key directly', () => {
    const onChange = renderStepper('G');

    fireEvent.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Baixar meio tom' }));
    fireEvent.change(screen.getByLabelText('Tom'), { target: { value: 'Bb' } });

    expect(onChange.mock.calls).toEqual([['Ab'], ['F#'], ['Bb']]);
  });

  it('highlights a key that differs from the original and says which one it was', () => {
    renderStepper('A', 'G');

    expect(container().dataset.changed).toBe('true');
    expect(screen.getByText('Tom original: G')).toBeTruthy();
  });

  it('does not highlight the original key', () => {
    renderStepper('G', 'G');

    expect(container().dataset.changed).toBe('false');
    expect(screen.queryByText(/Tom original/)).toBeNull();
  });

  it('can be disabled', () => {
    render(
      <KeyStepper label="Tom" value="G" originalKey="G" onChange={() => undefined} disabled />,
    );

    expect(screen.getByRole('button', { name: 'Subir meio tom' })).toHaveProperty('disabled', true);
  });
});
