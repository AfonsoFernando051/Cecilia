import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Espera as transições de cor que já começaram. O axe mede as cores do instante: um botão
 * recém-habilitado, no meio do caminho entre as duas, não passa no contraste.
 */
const settled = (page: Page) =>
  page.evaluate(async () => {
    const transitions = document
      .getAnimations()
      .filter((animation) => animation instanceof CSSTransition);
    await Promise.allSettled(transitions.map((transition) => transition.finished));
  });

/**
 * Espera o título da página: na troca de tela, o Next.js tira o anterior antes de pôr o novo. Se
 * ele não vier, a varredura segue e acusa a falta.
 */
const titled = (page: Page) =>
  page.waitForFunction(() => document.title !== '', undefined, { timeout: 5_000 }).catch(() => {});

/**
 * Violações de acessibilidade (WCAG 2.2 AA) na página. O axe roda só no Chromium: no Firefox
 * do Playwright (159) a página morre com falha de segmentação na navegação seguinte a uma
 * varredura. Nos outros navegadores as jornadas conferem o fluxo e a largura.
 */
export async function axeViolations(page: Page, rule?: string, disabled: string[] = []) {
  if (page.context().browser()?.browserType().name() !== 'chromium') return [];
  await titled(page);
  await settled(page);
  const builder = new AxeBuilder({ page }).disableRules(disabled);
  const { violations } = await (rule ? builder.withRules(rule) : builder.withTags(WCAG)).analyze();
  return violations;
}
