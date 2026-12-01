import type { Page } from '@playwright/test';

/**
 * Os dados fictícios são de novembro e dezembro de 2026. Fixar o relógio impede que
 * os testes mudem de resultado conforme o dia em que rodam.
 */
export const useDemoClock = (page: Page) =>
  page.clock.setFixedTime(new Date('2026-11-30T12:00:00-03:00'));
