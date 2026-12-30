/** Sair do evento com o repertório editado e não salvo pergunta antes (DEM-177). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

for (const width of [390, 1440]) {
  test(`asks before losing the changes of the setlist at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    const question = page.getByRole('dialog', { name: 'Sair do evento sem salvar?' });
    const unsaved = main.getByText(/Há alterações ainda não salvas\./);
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    await main.locator('a[href="/events/event-sunday-mass"]').first().click();
    const key = main.getByLabel('Tom de Luz da Manhã');
    await expect(key).toBeVisible();
    const event = page.url();
    await key.selectOption('A');
    await expect(unsaved).toBeVisible();

    // Um link da página: ficar mantém a edição.
    await main.getByRole('link', { name: 'Editar evento' }).click();
    await expect(question).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    await question.getByRole('button', { name: 'Voltar' }).click();
    await expect(question).toBeHidden();
    await expect(unsaved).toBeVisible();

    // O voltar do navegador, onde ele deixa segurar.
    if (await page.evaluate(() => 'navigation' in window)) {
      await page.evaluate(() => window.history.back());
      await expect(question).toBeVisible();
      expect(page.url()).toBe(event);
      await question.getByRole('button', { name: 'Sair sem salvar' }).click();
    } else {
      await page.goBack();
    }
    await expect(page).not.toHaveURL(event);
    await expect(main.getByRole('heading', { level: 1 })).toBeVisible();
  });
}
