import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';
import { expectActiveSpace, signUp, SONG } from './journeys';

test.use({ storageState: { cookies: [], origins: [] } });

async function expectHighlight(page: Page, name: string) {
  const target = page.locator(`[data-home-tour="${name}"]:visible`).first();
  await expect(target).toBeInViewport({ ratio: 1 });
  const ring = page.getByTestId('home-tour-ring');
  await expect
    .poll(async () => {
      const rect = await target.boundingBox();
      const box = await ring.boundingBox();
      return (
        rect &&
        box &&
        Math.abs(rect.x - box.x - 4) < 1 &&
        Math.abs(rect.y - box.y - 4) < 1 &&
        Math.abs(rect.width - box.width + 8) < 1
      );
    })
    .toBe(true);
}

for (const path of ['group', 'personal'] as const) {
  test(`home tour in the ${path} space`, async ({ page }) => {
    const width = path === 'group' ? 390 : 1440;
    await page.setViewportSize({ width, height: 844 });
    await signUp(page, 'Pessoa do Guia', `guide-${path}-${Date.now()}@example.test`);
    const dialog = page.getByRole('dialog');
    const click = (name: string) => dialog.getByRole('button', { name, exact: true }).click();
    const replay = page.getByRole('button', { name: 'Rever tour' });
    await expect(dialog).toHaveAccessibleName('Passo 1 de 12 Conheça o seu Cecília');
    await check(page, 'tour-welcome', width);
    if (path === 'group') await click('Pular');
    else {
      await click('Começar');
      for (let step = 2; step < 12; step += 1) await click('Próximo');
      await click('Concluir');
    }
    await page.reload();
    await expect(replay).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await replay.click();
    await click('Começar');
    await expectHighlight(page, 'space');
    await click('Próximo');
    await expect(dialog).toHaveAccessibleName('Passo 3 de 12 Eventos e repertório');
    await expectHighlight(page, '/events');
    await check(page, 'tour-events', width);
    await click('Voltar');
    await page.setViewportSize({ width: width === 390 ? 1440 : 390, height: 640 });
    await expect(dialog.getByRole('button', { name: 'Próximo' })).toBeFocused();
    await expectHighlight(page, 'space');
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width, height: 844 });
    await expect(replay).toBeFocused();
    if (path === 'group') {
      await page.goto('/ministries/join');
      await page.getByLabel('Nome do ministério').fill('Ministério do Guia');
      await page.getByRole('button', { name: 'Criar ministério', exact: true }).click();
      // O seletor troca antes de o Início abrir; sair nesse intervalo aborta o `goto` no Firefox.
      await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
      await expectActiveSpace(page, 'Ministério do Guia');
    }
    await page.goto('/events/new');
    await page.getByLabel('Título').fill('Evento do Guia');
    await page.getByLabel('Data').fill('2027-01-10');
    await page.getByLabel('Local').fill('Local de teste');
    await page.getByRole('button', { name: 'Criar evento', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Evento do Guia', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
    await page.getByRole('button', { name: `Escolher ${SONG}` }).click();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.getByText('Rascunho salvo.')).toBeVisible();
    await page.goto('/');
    await expect(replay).toBeVisible();
    await expect(dialog).toHaveCount(0);
  });
}
