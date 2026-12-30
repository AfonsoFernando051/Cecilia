import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

describe('the user manual in PDF (BR70)', () => {
  it('is downloaded without an account', async () => {
    const response = await api.request('/manual/pdf');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/pdf');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="manual-cecilia.pdf"',
    );
    expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
    expect((await response.text()).startsWith('%PDF-')).toBe(true);
  });
});
