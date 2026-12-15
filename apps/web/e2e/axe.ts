import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Violações de acessibilidade (WCAG 2.2 AA) na página. O axe roda só no Chromium: no Firefox
 * do Playwright (159) a página morre com falha de segmentação na navegação seguinte a uma
 * varredura. Nos outros navegadores as jornadas conferem o fluxo e a largura.
 */
export async function axeViolations(page: Page, rule?: string, disabled: string[] = []) {
  if (page.context().browser()?.browserType().name() !== 'chromium') return [];
  const builder = new AxeBuilder({ page }).disableRules(disabled);
  const { violations } = await (rule ? builder.withRules(rule) : builder.withTags(WCAG)).analyze();
  return violations;
}
