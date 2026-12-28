import { expect, test } from '@playwright/test';
import { joinMinistry, publishSetlistAndInvite, signUp } from './journeys';

test('the coordination schedules a musician, who cannot go and says why (BR59)', async ({
  page,
  browser,
}) => {
  const unique = Date.now();
  await page.setViewportSize({ width: 1440, height: 900 });
  await signUp(page, 'Coordenadora da Escala', `escala-${unique}@example.test`);
  const code = await publishSetlistAndInvite(page, {
    ministry: 'Coro da escala',
    eventTitle: 'Missa da escala',
    date: '2027-01-10',
  });
  const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const musician = await context.newPage();
  await signUp(musician, 'Músico da Escala', `musico-escala-${unique}@example.test`);
  await joinMinistry(musician, code);

  await page.goto('/events');
  await page
    .getByRole('link', { name: /Missa da escala/ })
    .first()
    .click();
  const roster = page.getByRole('region', { name: 'Escala' });
  await roster.getByRole('button', { name: 'Escalar alguém' }).click();
  const dialog = page.getByRole('dialog', { name: 'Escalar alguém' });
  await dialog.getByLabel('Pessoa').selectOption({ label: 'Músico da Escala' });
  await dialog.getByRole('checkbox', { name: 'Violão' }).check();
  await dialog.getByLabel('Outras funções').fill('Sanfona');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(roster.getByText('Violão, Sanfona')).toBeVisible();

  await musician.goto('/');
  await musician
    .getByRole('region', { name: 'Responda à escala' })
    .getByRole('link', { name: /Missa da escala/ })
    .click();
  const own = musician.getByRole('region', { name: 'Escala' });
  await own.getByRole('button', { name: 'Não posso' }).click();
  await own.getByLabel('Motivo (opcional)').fill('Trabalho');
  await own.getByRole('button', { name: 'Avisar que não posso' }).click();
  await expect(own.getByText('1 não vai')).toBeVisible();
  await musician.goto('/');
  await expect(musician.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
  await expect(musician.getByRole('region', { name: 'Responda à escala' })).toHaveCount(0);

  await page.reload();
  await expect(roster.getByText('Motivo: Trabalho')).toBeVisible();
  await context.close();
});
