import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Link de redefinição entregue ao adaptador de e-mail local para este endereço. */
function resetLinkFor(address: string): string | undefined {
  const outbox = process.env.E2E_MAIL_OUTBOX ?? '';
  return readdirSync(outbox)
    .map((name) => JSON.parse(readFileSync(join(outbox, name), 'utf8')))
    .find((message) => message.to === address)
    ?.text.match(/https?:\/\/\S+#token=\S+/)?.[0];
}

async function check(page: Page, name: string, width: number) {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(violations, name).toEqual([]);
  await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`), fullPage: true });
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/sign-in');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

const accountHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Sua conta' });
const signInHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Entrar' });

for (const { width, theme } of [
  { width: 390, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`account journey at ${width}px in ${theme} mode`, async ({ page, browser }) => {
    const email = `e2e-${width}-${Date.now()}@example.test`;
    const password = 'senha-do-teste-e2e';
    const newPassword = 'outra-senha-do-teste';
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });

    await page.goto('/sign-up');
    await expect(page.getByText(/Login simulado/)).toHaveCount(0);
    await page.getByLabel('Nome').fill('Pessoa E2E');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha').fill(password);
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(accountHeading(page)).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await check(page, 'account', width);

    // Os segredos ficam fora do alcance da página.
    const cookies = await page.context().cookies();
    for (const name of ['mm_access', 'mm_refresh']) {
      expect(cookies.find((cookie) => cookie.name === name)).toMatchObject({
        httpOnly: true,
        sameSite: 'Strict',
      });
    }
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/mm_access|mm_refresh/);

    // Voltar ao app mantém a sessão, mesmo depois de o acesso vencer.
    await page.reload();
    await expect(accountHeading(page)).toBeVisible();
    await page.context().clearCookies({ name: 'mm_access' });
    await page.reload();
    await expect(accountHeading(page)).toBeVisible();

    await page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(signInHeading(page)).toBeVisible();
    await page.goto('/');
    await expect(signInHeading(page)).toBeVisible();

    await signIn(page, email, 'senha-errada-123');
    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
    await check(page, 'sign-in', width);
    await signIn(page, email, password);
    await expect(accountHeading(page)).toBeVisible();

    // A redefinição acontece em outro navegador e encerra a sessão deste.
    const other = await browser.newContext({ viewport: { width, height: 900 } });
    const recovery = await other.newPage();
    await recovery.goto('/recover');
    await recovery.getByLabel('E-mail').fill(email);
    await recovery.getByRole('button', { name: 'Enviar instruções' }).click();
    await expect(recovery.getByText(/Se houver uma conta/)).toBeVisible();
    await expect.poll(() => resetLinkFor(email)).toBeTruthy();

    await recovery.goto(resetLinkFor(email) ?? '');
    await recovery.getByLabel('Nova senha', { exact: true }).fill(newPassword);
    await recovery.getByLabel('Repita a nova senha').fill(newPassword);
    expect(recovery.url()).not.toContain('token=');
    await check(recovery, 'reset-password', width);
    await recovery.getByRole('button', { name: 'Salvar nova senha' }).click();
    await expect(recovery.getByText(/Senha alterada/)).toBeVisible();
    await other.close();

    await page.reload();
    await expect(signInHeading(page)).toBeVisible();
    await signIn(page, email, password);
    await expect(page.getByText('E-mail ou senha inválidos.')).toBeVisible();
    await signIn(page, email, newPassword);
    await expect(accountHeading(page)).toBeVisible();
  });
}
