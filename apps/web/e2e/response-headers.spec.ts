import { expect, test } from '@playwright/test';

test('every page forbids being framed and guessing its type, and keeps the address private', async ({
  request,
}) => {
  for (const path of ['/', '/sign-in', '/offline', '/tuner']) {
    const response = await request.get(path);
    const headers = response.headers();

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-powered-by']).toBeUndefined();
    // Só a própria origem pede o microfone, para o afinador; nenhum iframe de fora (ADR-033).
    expect(headers['permissions-policy']).toBe('microphone=(self)');
  }
});
