import { describe, expect, it } from 'vitest';
import { leavesPlatformWithoutAdmin } from './platform-roles';

describe('leavesPlatformWithoutAdmin', () => {
  it('refuses removing the only administrator', () => {
    const change = { userId: 'ana', role: 'admin', granted: false } as const;

    expect(leavesPlatformWithoutAdmin(['ana'], change)).toBe(true);
  });

  it('allows removing an administrator when another one stays', () => {
    const change = { userId: 'ana', role: 'admin', granted: false } as const;

    expect(leavesPlatformWithoutAdmin(['ana', 'bruno'], change)).toBe(false);
  });

  it.each([
    { userId: 'ana', role: 'admin', granted: true },
    { userId: 'ana', role: 'moderator', granted: false },
    { userId: 'bruno', role: 'admin', granted: false },
  ] as const)('does not mind $role/$granted for $userId', (change) => {
    expect(leavesPlatformWithoutAdmin(['ana'], change)).toBe(false);
  });
});
