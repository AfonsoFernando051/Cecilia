import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LogoMark } from './logo-mark';

describe('LogoMark', () => {
  it('takes its colors from the chosen palette', () => {
    const { container } = render(<LogoMark />);

    expect(container.querySelector('rect')?.getAttribute('fill')).toBe('var(--mm-logo-background)');
    expect(container.querySelector('circle')?.getAttribute('stroke')).toBe('var(--mm-logo-mark)');
  });

  it('draws the organ of the app icon: four pipes on a base, inside the halo', () => {
    const { container } = render(<LogoMark />);

    const pipes = container.querySelectorAll('[data-pipe]');
    expect(pipes).toHaveLength(4);
    pipes.forEach((pipe) => expect(pipe.getAttribute('fill')).toBe('var(--mm-logo-mark)'));
  });

  it('is decorative, because the product name is written beside it', () => {
    const { container } = render(<LogoMark />);

    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
