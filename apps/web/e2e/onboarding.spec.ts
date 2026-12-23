import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';

// Um navegador que nunca abriu o app (BR52).
test.use({ storageState: { cookies: [], origins: [] } });

for (const width of [390, 1440]) {
  test(`presents the app on the first visit and follows the chosen start at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/sign-in');

    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Boas-vindas ao app do seu ministério de música');
    expect(await axeViolations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Conhecer o app' }).click();
    await expect(title).toHaveText('O repertório de cada celebração');
    await expect(title).toBeFocused();
    // Cada passo das funcionalidades, com a acessibilidade conferida em cada um.
    for (const next of [
      'Todas as cifras num só lugar',
      'As suas listas para ensaiar',
      'A cifra no seu tom',
      'Do ensaio ao altar',
      'Voz aquecida e em evolução',
      'Instrumento afinado, tempo certo',
    ]) {
      await page.getByRole('button', { name: 'Próximo' }).click();
      await expect(title).toHaveText(next);
      expect(await axeViolations(page)).toEqual([]);
    }
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(title).toHaveText('Voz aquecida e em evolução');
    await page.getByRole('button', { name: 'Pular' }).click();
    await expect(title).toHaveText('Como você quer usar o Cecília?');
    await page.getByRole('radio', { name: /Tenho um convite/ }).check();
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.getByRole('button', { name: 'Criar conta e usar o convite' }).click();

    await expect(page).toHaveURL(/\/sign-up$/);
    await page.getByLabel('Nome').fill('Pessoa Nova');
    await page.getByLabel('E-mail').fill('nova@exemplo.invalid');
    await page.getByRole('textbox', { name: 'Senha', exact: true }).fill('12345678');
    await page.getByRole('textbox', { name: 'Confirme a senha' }).fill('12345678');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page).toHaveURL(/\/ministries\/join$/);
  });
}

test('shows the sign in on a later visit', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Já tenho conta · Entrar' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Entrar');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Entrar');
});
