import { expect, test } from '@playwright/test';
import { check } from './accessible';

for (const [path, title, detail] of [
  ['/privacy', 'Privacidade', 'microfone'],
  ['/terms', 'Termos de uso', 'conta'],
] as const) {
  test(`${path} is accessible without a session and says who is responsible and since when`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    const main = page.getByRole('main');
    await expect(main).toContainText('Em vigor desde 23 de dezembro de 2026');
    await expect(main).toContainText('Fernando Afonso de Souza Dias');
    await expect(main).toContainText('Menores de 18 anos');
    await expect(main.getByRole('link', { name: 'afonsofernando051@gmail.com' })).toHaveAttribute(
      'href',
      'mailto:afonsofernando051@gmail.com',
    );
    await expect(page.getByRole('main')).toContainText(detail);
    if (path === '/privacy') {
      await expect(page.getByRole('main')).toContainText(
        'afinador e o Treino vocal usam o microfone',
      );
      await expect(page.getByRole('main')).toContainText(/extensão vocal.*trocar de conta/);
      await expect(page.getByRole('main')).toContainText(
        /Minha extensão.*Voltar para grave, média ou aguda/,
      );
    }
    await expect(page.getByRole('link', { name: 'Direitos autorais' })).toHaveCount(0);
    await check(page, path.slice(1), 320);
    await page.getByRole('link', { name: 'Excluir sua conta' }).click();
    await expect(page).toHaveURL(/\/delete-account$/);
    await expect(page.getByRole('link', { name: title, exact: true })).toHaveAttribute(
      'href',
      path,
    );
  });
}

test('has no copyright page', async ({ page }) => {
  const response = await page.goto('/copyright');
  expect(response?.status()).toBe(404);
});
