import { describe, expect, it } from 'vitest';
import {
  acceptInvitation,
  invitationStatus,
  revokeInvitation,
  type Invitation,
} from './invitations';

const now = new Date('2026-12-01T12:00:00Z');
const pending: Invitation = {
  id: 'i1',
  ministryId: 'min1',
  roleId: 'musician',
  status: 'pending',
  expiresAt: '2026-12-08T12:00:00Z',
};

describe('invitationStatus', () => {
  it('is valid while pending and before expiry', () => {
    expect(invitationStatus(pending, now)).toBe('valid');
  });

  it('is expired at or after the expiry instant', () => {
    expect(invitationStatus(pending, new Date('2026-12-08T12:00:00Z'))).toBe('expired');
  });

  it('reflects revoked and accepted invitations', () => {
    expect(invitationStatus({ ...pending, status: 'revoked' }, now)).toBe('revoked');
    expect(invitationStatus({ ...pending, status: 'accepted' }, now)).toBe('used');
  });
});

describe('acceptInvitation', () => {
  it('accepts a valid invitation once', () => {
    const first = acceptInvitation(pending, now);
    expect(first).toEqual({ ok: true, value: { ...pending, status: 'accepted' } });

    const second = first.ok ? acceptInvitation(first.value, now) : first;
    expect(second).toEqual({ ok: false, error: 'used' });
  });

  it('fails for expired and revoked invitations', () => {
    expect(acceptInvitation(pending, new Date('2027-01-01T00:00:00Z'))).toEqual({
      ok: false,
      error: 'expired',
    });
    expect(acceptInvitation({ ...pending, status: 'revoked' }, now)).toEqual({
      ok: false,
      error: 'revoked',
    });
  });
});

describe('revokeInvitation', () => {
  it('revokes a pending invitation', () => {
    expect(revokeInvitation(pending)).toEqual({
      ok: true,
      value: { ...pending, status: 'revoked' },
    });
  });

  it('cannot revoke an accepted invitation', () => {
    expect(revokeInvitation({ ...pending, status: 'accepted' })).toEqual({
      ok: false,
      error: 'used',
    });
  });
});
