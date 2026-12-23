import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CapoControl } from './capo-control';

function Harness({
  initial = 0,
  onChange = vi.fn(),
}: {
  initial?: number;
  onChange?: (n: number) => void;
}) {
  const [capo, setCapo] = useState(initial);
  return (
    <CapoControl
      accessibleLabel="Capotraste de Abba"
      soundKey="E"
      value={capo}
      onChange={(fret) => {
        setCapo(fret);
        onChange(fret);
      }}
    />
  );
}

describe('CapoControl', () => {
  it('shows the chosen fret in a compact button instead of a long list', () => {
    render(<Harness initial={2} />);

    expect(
      screen.getByRole('button', { name: 'Capotraste de Abba: Capo 2' }).textContent,
    ).toContain('Capo 2');
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('chooses the fret on the neck of the guitar and keeps the key that sounds', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: 'Capotraste de Abba: Sem capo' }));
    const dialog = screen.getByRole('dialog', { name: 'Capotraste' });
    expect(within(dialog).getByText('A música continua soando em E.')).toBeTruthy();
    await user.click(within(dialog).getByRole('radio', { name: '2ª casa' }));

    expect(onChange).toHaveBeenLastCalledWith(2);
    expect(within(dialog).getByRole('radio', { name: '2ª casa' })).toHaveProperty('checked', true);
    expect(within(dialog).getByText('Você toca as formas de D')).toBeTruthy();
  });

  it('suggests the frets where the song is played with open shapes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: /Capotraste de Abba/ }));
    const suggestions = screen.getByRole('list', { name: 'Formas abertas, sem pestana' });
    const labels = within(suggestions)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(labels).toEqual([
      'Sem capotrasteformas de E',
      '2ª casaformas de D',
      '4ª casaformas de C',
      '7ª casaformas de A',
    ]);

    await user.click(within(suggestions).getByRole('button', { name: /4ª casa/ }));
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  it('keeps announcing the summary beside the button', () => {
    render(<Harness initial={2} />);

    expect(screen.getByText('Tom E · Capotraste na 2ª casa · Toque em D')).toBeTruthy();
  });
});
