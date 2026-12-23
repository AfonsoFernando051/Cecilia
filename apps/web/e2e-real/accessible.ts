import { expect, test, type Page } from '@playwright/test';
import { axeViolations } from '../e2e/axe';

/** Sem violações no axe, sem rolagem lateral, e com uma imagem para conferência. */
export async function check(page: Page, name: string, width: number) {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    width,
  );
  expect(await axeViolations(page), name).toEqual([]);
  await page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`), fullPage: true });
}
