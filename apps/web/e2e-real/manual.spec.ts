import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { check } from './accessible';

// BR70: o manual abre sem conta, e o PDF vem do servidor de verdade.
for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`reads and downloads the manual without an account at ${width}px in ${theme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/about');
    await page.getByRole('link', { name: 'Ver o manual completo' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Manual do Cecília' })).toBeVisible();
    await check(page, 'manual', width);

    await page
      .getByRole('navigation', { name: 'Neste manual' })
      .getByRole('link', { name: 'Modo músico' })
      .click();
    await expect(page.getByRole('heading', { level: 2, name: 'Modo músico' })).toBeInViewport();

    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Baixar em PDF' }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('manual-cecilia.pdf');
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  });
}
