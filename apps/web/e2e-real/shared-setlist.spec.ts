/** BR40: o repertório publicado de um ministério, aberto por link por uma conta de fora. */
import { expect, test } from '@playwright/test';
import { PASSWORD, SONG, publishSetlistAndInvite, signUp } from './journeys';

test('shares a published repertoire by link with an account outside the ministry', async ({
  page,
  browser,
  baseURL,
}) => {
  const unique = Date.now();
  const ministry = `Coro que compartilha ${unique}`;
  const eventTitle = 'Missa compartilhada';
  await signUp(page, 'Coordenação', `coord-share-${unique}@example.test`);
  await publishSetlistAndInvite(page, { ministry, eventTitle, date: '2026-12-20' });

  // Quem publica gera o link na tela do evento.
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Eventos' })
    .click();
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(eventTitle) })
    .click();
  const share = page.getByRole('region', { name: 'Compartilhar o repertório' });
  const created = page.waitForResponse(
    (reply) => reply.url().endsWith('/setlist/share') && reply.request().method() === 'POST',
  );
  await share.getByRole('button', { name: 'Gerar link' }).click();
  expect((await created).status()).toBe(201);
  const link = await share.getByRole('textbox', { name: 'Link do repertório' }).inputValue();
  expect(link).toMatch(/\/shared-setlist#code=[A-Za-z0-9_-]{32}$/);

  // Uma pessoa sem conta abre o link, vê e toca o repertório (DEM-120).
  const guest = await browser.newPage({ baseURL });
  await guest.goto(link);
  await expect(guest.getByRole('heading', { level: 1, name: eventTitle })).toBeVisible();
  await expect(guest.getByText(`Compartilhado por ${ministry}`)).toBeVisible();
  await guest.getByRole('button', { name: 'Tocar no modo músico' }).click();
  await expect(guest.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
  await guest.getByRole('button', { name: 'Sair do modo músico' }).click();

  // Para usar as músicas, cria a conta ali mesmo.
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.getByLabel('Nome').fill('Musicista de outro coro');
  await guest.getByLabel('E-mail').fill(`guest-share-${unique}@example.test`);
  await guest.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await guest.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await expect(guest.getByRole('heading', { level: 1, name: eventTitle })).toBeVisible();
  await expect(guest.getByText(`Compartilhado por ${ministry}`)).toBeVisible();
  await expect(
    guest.getByRole('list', { name: 'Músicas do repertório' }).getByText(SONG),
  ).toBeVisible();
  await expect(guest.getByText('Matriz')).toHaveCount(0);

  // Toca no modo músico e volta.
  await guest.getByRole('button', { name: 'Tocar no modo músico' }).click();
  await expect(guest.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
  await guest.getByRole('button', { name: 'Sair do modo músico' }).click();
  await expect(guest.getByRole('heading', { level: 1, name: eventTitle })).toBeVisible();

  // Guarda numa playlist e cria um evento no próprio espaço com o repertório.
  await guest.getByRole('button', { name: 'Salvar como playlist' }).click();
  await expect(guest.getByText(`Playlist “${eventTitle}” criada.`)).toBeVisible();
  await guest.getByRole('link', { name: 'Criar evento com este repertório' }).click();
  await expect(guest.getByText(`Repertório: ${eventTitle}`)).toBeVisible();
  await guest.getByLabel('Data').fill('2027-01-10');
  await guest.getByLabel('Local').fill('Capela');
  await guest.getByRole('button', { name: 'Criar evento' }).click();
  await expect(guest.getByText('Repertório copiado para o rascunho.')).toBeVisible();
  await guest.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(guest.getByText('Rascunho salvo.')).toBeVisible();

  // Parar de compartilhar fecha o link para quem o recebeu.
  await share.getByRole('button', { name: 'Parar de compartilhar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Parar' }).click();
  await expect(share.getByText('Nenhum link deste repertório abre mais.')).toBeVisible();
  await guest.goto(link);
  await expect(guest.getByText('Este link não abre mais')).toBeVisible();
  const visitor = await (await browser.newContext({ baseURL })).newPage();
  await visitor.goto(link);
  await expect(visitor.getByText('Este link não abre mais')).toBeVisible();
  await visitor.context().close();
  await guest.close();
});
