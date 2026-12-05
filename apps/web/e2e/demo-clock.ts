import type { Page } from '@playwright/test';

/**
 * Os eventos de demonstração acompanham o dia atual. Fixar o relógio mantém as datas
 * que os testes conferem, em qualquer dia em que rodem.
 */
export const useDemoClock = (page: Page) =>
  page.clock.setFixedTime(new Date('2026-11-30T12:00:00-03:00'));
