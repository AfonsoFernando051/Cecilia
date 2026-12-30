import { expect, test, type Locator, type Page } from '@playwright/test';
import { useDemoClock } from './demo-clock';
import { axeViolations } from './axe';
import { chooseMinistry } from './choose-ministry';

const signIn = async (page: Page) => {
  await useDemoClock(page);
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
  await chooseMinistry(page);
};
const PALETTES = [
  { label: 'Laranja quente', name: 'orange', light: '#C2410C', dark: '#FF8A4C' },
  { label: 'Verde vivo', name: 'green', light: '#157347', dark: '#4ACB8B' },
  { label: 'Azul-petróleo', name: 'teal', light: '#0B6E8A', dark: '#4FC3E0' },
  { label: 'Clássico', name: 'classic', light: '#243B32', dark: '#A8C8B4' },
  { label: 'Cecília', name: 'cecilia', light: '#1F3A68', dark: '#E9B748' },
];

for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`chooses the colors at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const primary = () =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--mm-primary').trim(),
      );

    await signIn(page);
    await page
      .getByRole('navigation', { name: width >= 1024 ? 'Principal' : 'Seções' })
      .getByRole('link', { name: 'Perfil' })
      .click();
    await page.getByRole('link', { name: /Aparência/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Aparência' })).toBeVisible();
    await page.getByRole('radio', { name: theme === 'light' ? 'Claro' : 'Escuro' }).check();

    for (const palette of PALETTES) {
      await page.getByRole('radio', { name: palette.label }).check();
      await expect(page.locator('html')).toHaveAttribute('data-palette', palette.name);
      expect(await primary()).toBe(palette[theme]);
      const violations = await axeViolations(page);
      expect(violations, palette.name).toEqual([]);
      await page.screenshot({
        path: test.info().outputPath(`profile-${palette.name}-${theme}-${width}.png`),
        fullPage: true,
      });
    }

    // A escolha volta depois de recarregar, junto com o claro ou escuro.
    await page.getByRole('radio', { name: 'Verde vivo' }).check();
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'green');
    await expect(page.locator('html')).toHaveClass(theme);
    expect(await primary()).toBe(theme === 'light' ? '#157347' : '#4ACB8B');
  });
}

for (const { app, stage, appBackground, stageBackground, toggle } of [
  {
    app: 'light',
    stage: 'dark',
    appBackground: 'rgb(248, 245, 238)',
    stageBackground: 'rgb(16, 27, 51)',
    toggle: false,
  },
  {
    app: 'dark',
    stage: 'light',
    appBackground: 'rgb(16, 27, 51)',
    stageBackground: 'rgb(248, 245, 238)',
    toggle: true,
  },
] as const) {
  test(`paints the page like the ${stage} stage over a ${app} app`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 });
    await page.emulateMedia({ colorScheme: app });
    // O que aparece ao puxar além do fim e a cor da barra de rolagem vêm do `<html>`.
    const canvas = () =>
      page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return { scheme: style.colorScheme, background: style.backgroundColor };
      });

    await signIn(page);
    await page
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('link', { name: 'Abrir modo músico' }).click();
    if (toggle) {
      await page.getByRole('button', { name: 'Ajustes de leitura' }).click();
      await page.getByRole('button', { name: 'Usar tema claro' }).click();
    }

    await expect.poll(canvas).toEqual({ scheme: stage, background: stageBackground });

    await page.getByRole('link', { name: 'Sair do modo músico' }).click();
    await expect(page.getByRole('link', { name: 'Abrir modo músico' })).toBeVisible();
    await expect.poll(async () => (await canvas()).scheme).toBe(app);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      appBackground,
    );
  });
}

test('keeps a long dialog inside the screen while the browser bar is showing', async ({
  page,
  browserName,
}) => {
  // A barra do navegador só pode ser emulada pelo protocolo de depuração do Chromium.
  test.skip(browserName !== 'chromium', 'emulação disponível só no Chromium');
  const visibleHeight = 500;
  const browserBarHeight = 100;
  await page.setViewportSize({ width: 390, height: visibleHeight });
  await signIn(page);
  await page.getByRole('link', { name: 'Novo evento' }).click();
  await page.getByLabel('Título').fill('Missa de demonstração');
  await page.getByLabel('Data').fill('2026-12-20');
  await page.getByLabel('Local').fill('Igreja matriz (fictícia)');
  await page.getByRole('button', { name: 'Criar evento' }).click();

  // Como no celular: `vh` mede a tela sem a barra do navegador, maior que a área visível.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Emulation.setSmallViewportHeightDifferenceOverride', {
    difference: browserBarHeight,
  });
  await page.getByRole('button', { name: 'Adicionar música em Entrada' }).click();
  const dialog = page.getByRole('dialog', { name: 'Adicionar música: Entrada' });
  await expect(dialog.getByRole('button', { name: /Escolher/ }).first()).toBeVisible();

  const box = await dialog.boundingBox();
  expect(box?.y).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(visibleHeight);
});

/** Passa o mouse no botão em cada paleta: a cor muda e o texto continua legível. */
async function expectReadableHover(page: Page, button: Locator) {
  // Sem transição, a cor medida é a final.
  await page.addStyleTag({ content: '*{transition:none!important}' });
  const background = () => button.evaluate((el) => getComputedStyle(el).backgroundColor);

  for (const { name } of PALETTES) {
    await page.evaluate((palette) => {
      document.documentElement.dataset.palette = palette;
    }, name);
    await page.mouse.move(0, 0);
    const resting = await background();
    await button.hover();
    expect(await background(), `${name}: o hover precisa aparecer`).not.toBe(resting);
    const violations = await axeViolations(page, 'color-contrast');
    expect(violations, name).toEqual([]);
  }
}

for (const scheme of ['light', 'dark'] as const) {
  test(`keeps hovered buttons readable in every palette in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await signIn(page);
    await expectReadableHover(page, page.getByRole('link', { name: 'Novo evento' }));

    await page
      .getByRole('link', { name: /Missa das 10h/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Mais ações do evento' }).click();
    await page.getByRole('button', { name: 'Cancelar evento' }).click();
    const confirm = page.getByRole('dialog').locator('button.bg-destructive');
    await expectReadableHover(page, confirm);
  });
}
