import { it, expect } from 'vitest';
import { createSender, errorFrom } from './http';
it('accepts only server support UUIDs on 5xx responses', async () => {
  const id = '189b184e-12c1-4cad-ae02-61bfb1ab14a1';
  for (const [status, value, expected] of [
    [503, id, id],
    [500, 'private', undefined],
    [403, id, undefined],
  ] as const) {
    const send = createSender(
      {
        baseUrl: '',
        fetch: async () => new Response('oops', { status, headers: { 'x-support-id': value } }),
      },
      'omit',
    );
    expect(errorFrom(await send('/')).supportId).toBe(expected);
  }
});
