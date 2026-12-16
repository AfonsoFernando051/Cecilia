import { ENTITLEMENTS } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

/** O que o servidor responde a toda conta enquanto não há decisão comercial (BR47). */
const FREE_WITH_EVERYTHING = { planId: 'free', entitlements: [...ENTITLEMENTS] };

describe('plan and entitlements of the account (RF24, ADR-046)', () => {
  let harness: Harness;
  const fixtures = ministryFixtures(() => harness);
  beforeAll(async () => (harness = await startHarness()));
  afterAll(() => harness.stop());

  it('requires a session', async () => {
    const anonymous = await harness.request('/me/entitlements');
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get('www-authenticate')).toBe('Bearer');

    expect((await harness.request('/me/entitlements', 'not-a-token')).status).toBe(401);
  });

  it('puts a new account on the free plan with every entitlement, never cached', async () => {
    const { token } = await fixtures.account();

    const response = await harness.request('/me/entitlements', token);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(FREE_WITH_EVERYTHING);
  });

  it('blocks nothing for anyone, whatever the role in a ministry or on the platform', async () => {
    const { admin, guest } = await fixtures.ministryWith('Músicos');
    const platformAdmin = await fixtures.account();
    await harness.database.query(
      'UPDATE users SET is_admin = true, is_moderator = true WHERE id = $1',
      [platformAdmin.userId],
    );

    for (const { token } of [admin, guest, platformAdmin]) {
      const response = await harness.request('/me/entitlements', token);
      expect(await response.json()).toEqual(FREE_WITH_EVERYTHING);
    }
  });
});
