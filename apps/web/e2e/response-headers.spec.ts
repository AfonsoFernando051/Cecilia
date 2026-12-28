import { expect, test } from '@playwright/test';

test('every page forbids being framed and guessing its type, and keeps the address private', async ({
  request,
}) => {
  for (const path of ['/', '/sign-in', '/offline', '/tuner', '/metronome']) {
    const response = await request.get(path);
    const headers = response.headers();

    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['x-powered-by']).toBeUndefined();
    // Só a própria origem pede o microfone, para o afinador; nenhum iframe de fora (ADR-033).
    expect(headers['permissions-policy']).toBe('microphone=(self)');
    // O navegador só fala HTTPS com a origem, fechando o downgrade na primeira visita.
    expect(headers['strict-transport-security']).toBe('max-age=63072000; includeSubDomains');
    // Janela isolada de outras origens, mas ainda falando com os popups que abre (Login Google).
    expect(headers['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
  }
});

test('each document authorizes its own inline scripts with a fresh nonce', async ({ request }) => {
  const nonces = new Set<string>();
  for (const path of ['/', '/sign-in', '/offline', '/tuner', '/metronome', '/offline']) {
    const response = await request.get(path);
    const policy = response.headers()['content-security-policy'] ?? '';
    expect(policy).toContain("frame-ancestors 'none'");
    const scripts = policy.split(';').find((rule) => rule.trim().startsWith('script-src '));
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(scripts).not.toContain("'unsafe-eval'");
    const nonce = scripts?.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    if (!nonce) throw new Error('Missing nonce');
    expect(nonces.has(nonce)).toBe(false);
    nonces.add(nonce);
    const html = await response.text();
    expect(html).toContain('mm.palette');
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
      if (!tag.includes(' src=')) expect(tag).toContain(`nonce="${nonce}"`);
    }
  }
});

test('the browser loads the theme and offline pages without CSP violations', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) violations.push(message.text());
  });
  for (const path of ['/sign-in', '/offline', '/tuner', '/metronome']) {
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(/\b(light|dark)\b/);
  }
  expect(violations).toEqual([]);
});

test('the www address leads to the main one, the only the API accepts for a session', async ({
  request,
}) => {
  const from = (host: string) =>
    request.get('/invite?origem=grupo', { headers: { host }, maxRedirects: 0 });

  const www = await from('www.appcecilia.com.br');
  expect(www.status()).toBe(308);
  expect(www.headers()['location']).toBe('https://appcecilia.com.br/invite?origem=grupo');
  expect((await from('appcecilia.com.br')).status()).toBe(200);
});
