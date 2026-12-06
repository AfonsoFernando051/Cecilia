import { describe, expect, it } from 'vitest';
import { decideRefresh, type RefreshState } from './session-rotation';

const NOW = new Date('2026-12-05T12:00:00.000Z');
const secondsAgo = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

const unused: RefreshState = {
  usedAt: null,
  sessionExpiresAt: new Date('2027-01-04T12:00:00.000Z'),
  sessionRevokedAt: null,
};

describe('decideRefresh', () => {
  it('rotates a secret that was not used yet in an active session', () => {
    expect(decideRefresh(unused, NOW)).toBe('rotate');
  });

  it('refuses a revoked session', () => {
    expect(decideRefresh({ ...unused, sessionRevokedAt: secondsAgo(1) }, NOW)).toBe('ended');
  });

  it('refuses a session that expired, including at the exact instant', () => {
    expect(decideRefresh({ ...unused, sessionExpiresAt: NOW }, NOW)).toBe('ended');
  });

  it('treats a second use within 10 seconds as a concurrent renewal', () => {
    expect(decideRefresh({ ...unused, usedAt: secondsAgo(10) }, NOW)).toBe('superseded');
  });

  it('treats a later second use as theft of the secret', () => {
    expect(decideRefresh({ ...unused, usedAt: secondsAgo(11) }, NOW)).toBe('reused');
  });

  it('does not report reuse for a session that already ended', () => {
    const ended = { ...unused, usedAt: secondsAgo(60), sessionRevokedAt: secondsAgo(30) };

    expect(decideRefresh(ended, NOW)).toBe('ended');
  });
});
