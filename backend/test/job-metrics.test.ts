import { it, expect } from 'vitest';
import { Metrics } from '../src/observability';
it('observes both scheduled jobs without changing their results', async () => {
  const { AccountPurgeSchedule } =
    await import('../src/identity/infrastructure/account-purge-schedule');
  const { LinkFillSchedule } =
    await import('../src/catalog-links/infrastructure/link-fill-schedule');
  const metrics = new Metrics();
  const purge = new AccountPurgeSchedule({ purgeDue: async () => undefined }, metrics);
  const links = new LinkFillSchedule({ runRound: async () => null }, metrics);
  purge.onApplicationBootstrap();
  links.onApplicationBootstrap();
  await purge.onModuleDestroy();
  await links.onModuleDestroy();
  expect(metrics.render()).toContain('task="link_fill",result="success"} 1');
  expect(metrics.render()).toContain('task="account_purge",result="success"} 1');
});
