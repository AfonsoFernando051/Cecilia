/** O Perfil em cada largura: o que a barra lateral já traz, e o que só ele oferece. */
import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';

const SIDEBAR_WIDTH = 1024;

/** Carla modera e administra a plataforma: a tela dela tem todas as partes. */
async function openProfile(page: Page, width: number) {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Carla Souza/ }).click();
  await page
    .getByRole('navigation', { name: width >= SIDEBAR_WIDTH ? 'Principal' : 'Seções' })
    .getByRole('link', { name: 'Perfil' })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Carla Souza' })).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
}

const deletion = (page: Page) => page.getByRole('button', { name: 'Excluir minha conta' });

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 390, theme: 'dark' },
  { width: 768, theme: 'dark' },
  { width: 1024, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`the profile at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: theme });
    await openProfile(page, width);
    const wide = width >= SIDEBAR_WIDTH;

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect(await axeViolations(page)).toEqual([]);

    // Na barra lateral já estão as outras seções e sair: no computador, o Perfil não os repete.
    const sections = page.getByRole('navigation', { name: 'Mais seções' });
    const signOut = page.getByRole('button', { name: 'Sair da conta' });
    await expect(sections).toBeVisible({ visible: !wide });
    await expect(signOut).toBeVisible({ visible: !wide });
    if (!wide) await expect(sections.getByRole('link', { name: 'Moderação' })).toBeVisible();

    const inUse = page.getByRole('link', { name: /Ministério de Música Exemplo/ });
    await expect(inUse.filter({ hasText: 'Em uso' })).toBeVisible();
  });

  test(`what deleting the account does, said at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ colorScheme: theme });
    await openProfile(page, width);

    await deletion(page).click();
    const dialog = page.getByRole('dialog', { name: 'Excluir minha conta' });
    await expect(dialog).toContainText('Agora: sua conta sai dos ministérios.');
    await expect(dialog.getByRole('button', { name: 'Excluir minha conta' })).toBeInViewport();
    expect(await axeViolations(page)).toEqual([]);
    const box = await dialog.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(deletion(page)).toBeFocused();
  });
}

test('the whole card chooses the theme and the colors, by touch or by keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: 'light' });
  await openProfile(page, 390);
  const card = (name: string) => page.locator('label').filter({ hasText: name });
  const option = (name: string) => page.getByRole('radio', { name });

  // No desenho, no alto do cartão, e não no nome nem num botão de opção.
  await card('Escuro').click({ position: { x: 12, y: 12 } });
  await expect(option('Escuro')).toBeChecked();
  await expect(page.locator('html')).toHaveClass(/dark/);

  // O Tab entra no grupo pelo cartão escolhido, com o foco à vista, e as setas mudam a escolha. Só
  // depois do Tab: o WebKit não dá `:focus-visible` a um botão de opção alcançado pelas setas.
  await page.getByRole('link', { name: 'Trocar senha' }).focus();
  await page.keyboard.press('Tab');
  await expect(option('Escuro')).toBeFocused();
  await expect(card('Escuro')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowLeft');
  await expect(option('Claro')).toBeChecked();
  await expect(page.locator('html')).toHaveClass(/light/);

  await card('Verde vivo').click({ position: { x: 12, y: 12 } });
  await expect(option('Verde vivo')).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'green');
});
