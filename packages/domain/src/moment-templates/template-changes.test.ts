import { describe, expect, it } from 'vitest';
import { templateChanges } from './template-changes';

describe('what an update changes in the public template (BR78)', () => {
  const before = { name: 'Retiro', description: '', moments: ['Chegada', 'Partilha', 'Envio'] };

  it('lists the moments that came in and out, and the texts that changed', () => {
    const after = {
      name: 'Retiro curto',
      description: '',
      moments: ['Chegada', 'Oração', 'Envio'],
    };

    expect(templateChanges(before, after)).toEqual({
      name: 'Retiro',
      description: null,
      added: ['Oração'],
      removed: ['Partilha'],
      reordered: false,
    });
  });

  it('points out a new order of the same moments, whatever the case and accents', () => {
    const after = { ...before, moments: ['envio', 'Chegada', 'Partilha'] };

    expect(templateChanges(before, after)).toMatchObject({
      added: [],
      removed: [],
      reordered: true,
    });
    expect(templateChanges(before, before)).toMatchObject({ name: null, reordered: false });
  });
});
