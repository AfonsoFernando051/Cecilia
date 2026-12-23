import { expect, test, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { openSection } from './open-section';
import { chooseMinistry } from './choose-ministry';

const NEW_PLACE = 'Capela nova (fictícia)';

async function switchAccount(page: Page, name: string, firstName: string) {
  await page.getByRole('button', { name: 'Ferramentas da demonstração' }).click();
  await page.getByLabel('Conta em uso').selectOption({ label: name });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: `Olá, ${firstName}` })).toBeVisible();
  await chooseMinistry(page);
}

async function openSundayMass(page: Page) {
  await openSection(page, 'Eventos');
  await page
    .getByRole('link', { name: /Missa das 10h/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Missa das 10h' })).toBeVisible();
}

// Os dados vivem em memória: a troca de conta acontece sem recarregar a página (DEM-026).
test('what one account changes is what another account sees', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
  await chooseMinistry(page);

  await openSundayMass(page);
  await page.getByRole('link', { name: 'Editar evento' }).click();
  await page.getByLabel('Local').fill(NEW_PLACE);
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText(NEW_PLACE)).toBeVisible();

  await switchAccount(page, 'Bruno Lima', 'Bruno');
  await openSundayMass(page);
  await expect(page.getByText(NEW_PLACE)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Editar evento' })).toHaveCount(0);

  await switchAccount(page, 'Ana Ribeiro', 'Ana');
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Ministério' })
    .click();
  await page.getByLabel('Papel de Bruno Lima').selectOption({ label: 'Coordenação' });
  await expect(page.getByLabel('Papel de Bruno Lima')).toHaveValue('role-parish-coordination');

  await switchAccount(page, 'Bruno Lima', 'Bruno');
  await openSundayMass(page);
  await expect(page.getByRole('link', { name: 'Editar evento' })).toBeVisible();
});
