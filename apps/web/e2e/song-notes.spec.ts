/** BR71, BR72: a coordenação anota e publica; o músico lê a sua em destaque e guarda um lembrete. */
import { MOCK_IDS } from '@missa/api-client/mock';
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';
import { useDemoClock } from './demo-clock';

for (const width of [360, 1440]) {
  test(`writes, publishes and reads the notes of a song at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    // A missa está na agenda do ministério, não no espaço pessoal (BR20).
    await chooseMinistry(page);
    await page
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();

    await page.getByRole('button', { name: 'Mais ações de Luz da Manhã' }).click();
    await page.getByRole('button', { name: 'Anotações de Luz da Manhã' }).click();
    const dialog = page.getByRole('dialog', { name: 'Anotações de Luz da Manhã' });
    for (const [audience, text] of [
      ['Voz', 'uníssono na primeira estrofe'],
      ['Baixo', 'entra só no refrão'],
    ] as const) {
      await dialog.getByLabel('Para quem').selectOption({ label: audience });
      await dialog.getByLabel('Anotação', { exact: true }).fill(text);
      await dialog.getByRole('button', { name: 'Guardar no rascunho' }).click();
      // Sem esperar, uma anotação que não entrou só apareceria como falta no modo músico.
      await expect(
        dialog.getByRole('list', { name: 'Anotações da equipe' }).getByText(text),
      ).toBeVisible();
    }
    await page.screenshot({ path: test.info().outputPath(`dialog-${width}.png`) });
    expect(await axeViolations(page)).toEqual([]);
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await page.getByRole('button', { name: 'Publicar repertório' }).click();
    await page.getByRole('button', { name: 'Publicar (simulado)' }).click();
    await expect(page.getByText(/Repertório publicado/)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`event-${width}.png`) });

    await page.getByRole('link', { name: 'Luz da Manhã', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/play/${MOCK_IDS.events.sundayMass}`));
    const notes = page.getByRole('list', { name: 'Anotações da equipe' }).getByRole('listitem');
    await expect(notes.first()).toContainText('Para você');
    await expect(notes.first()).toContainText('Voz: uníssono');
    await page.getByRole('button', { name: 'Anotar para mim' }).click();
    await page.getByLabel('Minha anotação').fill('nota longa no fim');
    await page.getByRole('button', { name: 'Salvar anotação' }).click();
    await page.getByRole('button', { name: 'Mais 2 anotações' }).click();
    await expect(page.getByText('nota longa no fim')).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await page.screenshot({ path: test.info().outputPath(`stage-${width}.png`) });
  });
}
