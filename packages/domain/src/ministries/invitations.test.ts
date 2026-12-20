import { describe, expect, it } from 'vitest';
import {
  acceptInvitation,
  hasValidInvitation,
  invitationStatus,
  revokeInvitation,
  type Invitation,
} from './invitations';

const now = new Date('2026-12-20T12:00:00Z');
const link: Invitation = {
  id: 'i1',
  ministryId: 'min1',
  roleId: 'musician',
  status: 'pending',
  createdAt: '2026-12-10T12:00:00Z',
  expiresAt: null,
};
/** Os convites gerados antes dos links de grupo prometeram um prazo, e o mantêm. */
const withDeadline: Invitation = { ...link, expiresAt: '2026-12-17T12:00:00Z' };

describe('invitationStatus (BR13)', () => {
  it('stays valid, however long ago the link was created', () => {
    expect(invitationStatus(link, new Date('2036-12-20T12:00:00Z'))).toBe('valid');
  });

  it('keeps the deadline of an invitation created with one', () => {
    expect(invitationStatus(withDeadline, new Date('2026-12-17T11:59:59Z'))).toBe('valid');
    expect(invitationStatus(withDeadline, new Date('2026-12-17T12:00:00Z'))).toBe('expired');
  });

  it('reflects revoked invitations and the ones used when they served once', () => {
    expect(invitationStatus({ ...link, status: 'revoked' }, now)).toBe('revoked');
    expect(invitationStatus({ ...link, status: 'accepted' }, now)).toBe('used');
  });
});

describe('hasValidInvitation (BR13)', () => {
  it('tells whether some link still lets people in', () => {
    const closed: Invitation[] = [withDeadline, { ...link, status: 'revoked' }];

    expect(hasValidInvitation([...closed, link], now)).toBe(true);
    expect(hasValidInvitation(closed, now)).toBe(false);
    expect(hasValidInvitation([], now)).toBe(false);
  });
});

describe('acceptInvitation (BR13)', () => {
  it('admits any number of people by the same link', () => {
    const first = acceptInvitation(link, { now, leftAt: null });
    expect(first).toEqual({ ok: true, value: link });

    expect(first.ok && acceptInvitation(first.value, { now, leftAt: null })).toEqual(first);
  });

  it('fails for expired, revoked and used invitations', () => {
    const outcomeOf = (invitation: Invitation) =>
      acceptInvitation(invitation, { now, leftAt: null });

    expect(outcomeOf(withDeadline)).toEqual({ ok: false, error: 'expired' });
    expect(outcomeOf({ ...link, status: 'revoked' })).toEqual({ ok: false, error: 'revoked' });
    expect(outcomeOf({ ...link, status: 'accepted' })).toEqual({ ok: false, error: 'used' });
  });

  it('does not bring back who left the ministry after the link was created', () => {
    const leftAt = '2026-12-10T12:00:01Z';

    expect(acceptInvitation(link, { now, leftAt })).toEqual({ ok: false, error: 'left' });
  });

  it('brings back who left before the link was created', () => {
    const leftAt = '2026-12-10T11:59:59Z';

    expect(acceptInvitation(link, { now, leftAt })).toEqual({ ok: true, value: link });
  });

  it('does not bring back who left at the very instant of the link', () => {
    expect(acceptInvitation(link, { now, leftAt: link.createdAt })).toEqual({
      ok: false,
      error: 'left',
    });
  });
});

describe('revokeInvitation', () => {
  it('revokes a link in use', () => {
    expect(revokeInvitation(link)).toEqual({ ok: true, value: { ...link, status: 'revoked' } });
  });

  it('cannot revoke an invitation used when it served once, nor one already revoked', () => {
    expect(revokeInvitation({ ...link, status: 'accepted' })).toEqual({ ok: false, error: 'used' });
    expect(revokeInvitation({ ...link, status: 'revoked' })).toEqual({
      ok: false,
      error: 'revoked',
    });
  });
});
