/** BR61 e BR62: alguém de fora do ministério toca num evento por convite, e o evento é duplicado. */
import { expect, test } from '@playwright/test';
import { PASSWORD, SONG, publishSetlistAndInvite, signUp } from './journeys';

const nextYear = new Date().getFullYear() + 1;

test('invites someone from outside to play in an event, and duplicates it', async ({
  page,
  browser,
  baseURL,
}) => {
  const unique = Date.now();
  const ministry = `Coro que convida ${unique}`;
  const eventTitle = 'Missa com convidados';
  await signUp(page, 'Coordenação', `coord-guest-${unique}@example.test`);
  await publishSetlistAndInvite(page, { ministry, eventTitle, date: `${nextYear}-06-20` });

  // O ícone no cartão do evento, na lista.
  await page
    .getByRole('navigation', { name: 'Principal' })
    .getByRole('link', { name: 'Eventos' })
    .click();
  await page.getByRole('button', { name: `Compartilhar evento ${eventTitle}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Compartilhar evento' });
  const field = dialog.getByLabel('Link do convite');
  await expect(field).toHaveValue(/\/event-invite#code=[\w-]{32}$/);
  const link = await field.inputValue();
  await dialog.getByRole('button', { name: 'Fechar' }).click();

  // Sem conta, a pessoa vê para o que foi convidada; para aceitar, cria a conta ali mesmo.
  const guest = await (await browser.newContext({ baseURL })).newPage();
  await guest.goto(link);
  await expect(guest.getByRole('heading', { name: eventTitle })).toBeVisible();
  await expect(guest.getByText(`${ministry} convidou você para tocar em:`)).toBeVisible();
  await guest.screenshot({ path: test.info().outputPath('invitation.png') });
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.getByLabel('Nome').fill('Violonista convidado');
  await guest.getByLabel('E-mail').fill(`guest-${unique}@example.test`);
  await guest.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await guest.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await guest.getByRole('button', { name: 'Criar conta' }).click();
  await guest.getByRole('button', { name: 'Aceitar convite' }).click();

  // No evento, vê e toca o publicado, sem nada para alterar.
  await expect(guest.getByRole('heading', { level: 1, name: eventTitle })).toBeVisible();
  await expect(guest.getByText(`A convite de ${ministry}`)).toBeVisible();
  await expect(guest.getByText(SONG).first()).toBeVisible();
  await expect(guest.getByRole('link', { name: 'Editar evento' })).toHaveCount(0);
  await expect(guest.getByRole('button', { name: 'Mais ações do evento' })).toHaveCount(0);
  await guest.screenshot({ path: test.info().outputPath('guest-event.png') });
  await guest.getByRole('link', { name: 'Abrir modo músico' }).click();
  await expect(guest.getByRole('heading', { level: 1, name: SONG })).toBeVisible();

  // Encontra o evento no Início, mesmo depois de recarregar.
  await guest.goto('/');
  const list = guest.getByRole('list', { name: 'Como convidado' });
  await expect(list.getByText(eventTitle)).toBeVisible();
  await guest.screenshot({ path: test.info().outputPath('guest-home.png') });

  // A coordenação vê quem aceitou e pode tirar.
  await page.reload();
  await page.getByRole('button', { name: `Compartilhar evento ${eventTitle}` }).click();
  await dialog.getByRole('button', { name: 'Tirar Violonista convidado do evento' }).click();
  await expect(dialog.getByText('Ninguém aceitou ainda.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await guest.reload();
  await expect(guest.getByRole('heading', { name: 'Atalhos' })).toBeVisible();
  await expect(list).toHaveCount(0);
  await guest.goto(link);
  await guest.getByRole('button', { name: 'Aceitar convite' }).click();
  await expect(guest.getByText(/Peça um novo link/)).toBeVisible();
  await guest.context().close();

  // Duplicar leva os dados e o repertório para outra data.
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(eventTitle) })
    .click();
  await page.getByRole('button', { name: 'Mais ações do evento' }).click();
  await page.getByRole('button', { name: 'Duplicar evento' }).click();
  await expect(page.getByLabel('Título')).toHaveValue(eventTitle);
  await page.getByLabel('Data', { exact: true }).fill(`${nextYear}-07-18`);
  await page.getByRole('button', { name: 'Criar evento' }).click();
  await expect(page.getByText('Repertório copiado para o rascunho.')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(page.getByText('Rascunho salvo.')).toBeVisible();
});
