import { describe, expect, it } from 'vitest';
import { interfaceMessages as t } from './index';

describe.each([
  ['web', t.setlist.revisionExplanation],
  ['mobile', t.setlist.revisionConfirmation],
])('the confirmation of a publication on %s', (_app, confirmation) => {
  it('speaks of the previous revision only when there is one', () => {
    expect(confirmation(1, false)).toBe('Cria a revisão 1, visível aos membros.');
    expect(confirmation(2, false)).toMatch(/^Cria a revisão 2, visível aos membros\. .*anterior/);
  });
});
