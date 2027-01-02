import { describe, expect, it } from 'vitest';
import { describeSharing } from './template-sharing';

const submission = { status: 'approved', reason: null } as const;

describe('how a template is shared (BR78)', () => {
  it('is private until something is sent', () => {
    expect(describeSharing([])).toEqual({ published: false, review: 'none', reason: null });
  });

  it('follows the latest submission, and the public copy apart from it', () => {
    expect(describeSharing([{ status: 'pending', reason: null }])).toEqual({
      published: false,
      review: 'pending',
      reason: null,
    });
    expect(describeSharing([submission])).toEqual({
      published: true,
      review: 'none',
      reason: null,
    });
    // A atualização recusada não tira do ar a versão aprovada.
    expect(describeSharing([{ status: 'rejected', reason: 'Repetido' }, submission])).toEqual({
      published: true,
      review: 'rejected',
      reason: 'Repetido',
    });
    expect(describeSharing([{ status: 'taken-down', reason: 'Nomes de noivos' }])).toEqual({
      published: false,
      review: 'taken-down',
      reason: 'Nomes de noivos',
    });
  });

  it('is private again after the author cancels or stops sharing', () => {
    for (const status of ['cancelled', 'withdrawn'] as const) {
      expect(describeSharing([{ status, reason: null }])).toEqual({
        published: false,
        review: 'none',
        reason: null,
      });
    }
  });
});
