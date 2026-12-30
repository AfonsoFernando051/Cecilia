import { describe, expect, it, vi } from 'vitest';
import { BASE_URL } from './fake-server';
import { createSender } from './http';
import { createHttpManualApi } from './manual';

const apiAnswering = (response: Response) => {
  const fetch = vi.fn(async () => response);
  return { fetch, manual: createHttpManualApi(createSender({ baseUrl: BASE_URL, fetch }, 'omit')) };
};

describe('the user manual', () => {
  it('arrives as the bytes of a PDF', async () => {
    const { fetch, manual } = apiAnswering(
      new Response('%PDF-1.3', { headers: { 'content-type': 'application/pdf' } }),
    );

    expect(new TextDecoder().decode(await manual.pdf())).toBe('%PDF-1.3');
    expect(fetch).toHaveBeenCalledWith(`${BASE_URL}/manual/pdf`, expect.anything());
  });

  it('refuses an answer that is not a PDF', async () => {
    const { manual } = apiAnswering(Response.json({ status: 'ok' }));

    await expect(manual.pdf()).rejects.toMatchObject({ kind: 'server' });
  });

  it('fails with the error of the server', async () => {
    const { manual } = apiAnswering(Response.json({}, { status: 503 }));

    await expect(manual.pdf()).rejects.toMatchObject({ kind: 'server' });
  });
});
