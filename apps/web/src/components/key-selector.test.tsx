import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeySelector } from './key-selector';

afterEach(cleanup);

describe('KeySelector', () => {
  it('offers the twelve keys of the same mode as the current key', () => {
    render(<KeySelector label="Tom" value="F#m" onChange={() => undefined} />);

    const options = screen.getAllByRole('option').map((o) => o.textContent);
    expect(options).toHaveLength(12);
    expect(options).toContain('F#m');
    expect(options).not.toContain('G');
  });

  it('reports the chosen key', () => {
    const onChange = vi.fn();
    render(<KeySelector label="Tom" value="G" onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Tom'), { target: { value: 'Bb' } });

    expect(onChange).toHaveBeenCalledWith('Bb');
  });

  it('steps one semitone with the buttons', () => {
    const onChange = vi.fn();
    render(<KeySelector label="Tom" value="G" onChange={onChange} withStepButtons />);

    fireEvent.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Descer meio tom' }));

    expect(onChange.mock.calls).toEqual([['Ab'], ['F#']]);
  });
});
