import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

describe('response headers', () => {
  it('protects every answer, including refusals and unknown paths', async () => {
    for (const path of ['/health', '/ministries', '/nao-existe']) {
      const response = await api.request(path);

      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(response.headers.get('cache-control')).toMatch(/no-store/);
    }
  });

  it('does not announce the framework', async () => {
    const response = await api.request('/health');

    expect(response.headers.get('x-powered-by')).toBeNull();
  });
});
