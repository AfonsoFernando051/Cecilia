import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LogoMark } from './logo-mark';

describe('LogoMark', () => {
  it('takes its colors from the chosen palette', () => {
    const { container } = render(<LogoMark />);

    expect(container.querySelector('rect')?.getAttribute('fill')).toBe('var(--mm-logo-background)');
    expect(container.querySelector('ellipse')?.getAttribute('fill')).toBe('var(--mm-logo-mark)');
  });
});
