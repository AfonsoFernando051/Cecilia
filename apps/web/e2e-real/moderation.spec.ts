import { expect, test, type Page } from '@playwright/test';
import { check } from './accessible';

const PASSWORD = 'senha-do-teste-e2e';
const VIDEO = 'https://youtu.be/abcDEF12_-3';
const TRACK = 'https://open.spotify.com/track/0123456789abcdefABCDEF';
/** Conta de moderação criada pelo servidor de teste (backend/scripts/e2e-server.ts). */
const MODERATOR = { email: 'moderacao@example.test', password: 'senha-da-moderacao-e2e' };

async function newAccountWithMinistry(page: Page, name: string, email: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Nome').fill(name);
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirme a senha', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.getByLabel('Nome do ministério').fill(`Coro de ${name}`);
  await page.getByRole('button', { name: 'Criar ministério' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
}

for (const { width, theme } of [
  { width: 390, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`moderation at ${width}px in ${theme} mode`, async ({ page, browser }) => {
    const unique = `${width}-${Date.now()}`;
    const title = `Cifra para moderar ${unique}`;
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await newAccountWithMinistry(page, 'Autora E2E', `autora-${unique}@example.test`);

    // Quem não modera não vê a área, e o servidor recusa mesmo pelo endereço direto.
    await page.goto('/moderation');
    await expect(page.getByText('Área restrita a moderadores')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Moderação' })).toHaveCount(0);

    await page.goto('/songs/new');
    await page.getByLabel('Título', { exact: true }).fill(title);
    await page.getByLabel('Artista ou autor').fill('Autora E2E');
    await page.getByLabel('Cifra em ChordPro').fill('[G]Letra fictícia de [D]moderação');
    await page.getByRole('checkbox', { name: 'Entrada' }).check();
    await page.getByRole('checkbox', { name: 'Advento' }).check();
    await page.getByLabel('Link do YouTube (opcional)').fill(VIDEO);
    await page.getByRole('checkbox', { name: /Declaro que tenho autorização/ }).check();
    await check(page, 'editor', width);
    await page.getByRole('button', { name: 'Enviar para moderação' }).click();
    await expect(page.getByText(/aguarda moderação/)).toBeVisible();

    // Uma música já publicada é denunciada para a moderação decidir.
    await page.goto('/songs');
    await page.getByLabel('Buscar por título ou artista').fill('comunhao');
    await page.getByRole('link', { name: /Comunhão de Teste/ }).click();
    await page.getByRole('button', { name: 'Denunciar música' }).click();
    await page.getByLabel('Motivo da denúncia').fill(`Letra com erro ${unique}`);
    await page.getByRole('button', { name: 'Enviar denúncia' }).click();
    await expect(page.getByText(/denúncia/i).first()).toBeVisible();

    // A moderação entra como qualquer pessoa e decide.
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const judge = await context.newPage();
    await judge.goto('/sign-in');
    await judge.getByLabel('E-mail').fill(MODERATOR.email);
    await judge.getByLabel('Senha', { exact: true }).fill(MODERATOR.password);
    await judge.getByRole('button', { name: 'Entrar' }).click();
    // A primeira execução cria o ministério da conta; as seguintes já o encontram.
    await expect(judge.getByRole('heading', { level: 1, name: /^Olá|Bem-vindo/ })).toBeVisible();
    if (await judge.getByLabel('Nome do ministério').isVisible()) {
      await judge.getByLabel('Nome do ministério').fill('Moderação do teste');
      await judge.getByRole('button', { name: 'Criar ministério' }).click();
    }
    await expect(judge.getByRole('heading', { level: 1, name: /^Olá/ })).toBeVisible();
    await judge.goto('/moderation');
    await expect(judge.getByRole('heading', { level: 1, name: 'Moderação' })).toBeVisible();
    await expect(judge.getByText(/simulad/i)).toHaveCount(0);
    await judge.getByRole('link', { name: title }).click();
    await expect(judge.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(judge.getByRole('button', { name: 'Abrir no YouTube' })).toBeVisible();
    await expect(judge.getByText('Momentos indicados: Entrada')).toBeVisible();
    await expect(judge.getByText('Tempos litúrgicos indicados: Advento')).toBeVisible();
    await check(judge, 'case', width);

    // A moderação corrige os momentos antes de aprovar, e a tela passa a mostrá-los.
    await judge.getByRole('checkbox', { name: 'Comunhão' }).check();
    await judge.getByRole('button', { name: 'Salvar momentos e tempos' }).click();
    await expect(judge.getByText('Momentos e tempos salvos.')).toBeVisible();
    await expect(judge.getByText('Momentos indicados: Entrada, Comunhão')).toBeVisible();

    // A moderação acrescenta a faixa, e a troca vale na hora.
    await judge.getByLabel('Link do Spotify').fill(TRACK);
    await judge.getByRole('button', { name: 'Salvar links' }).click();
    await expect(judge.getByText('Links salvos.')).toBeVisible();
    await expect(judge.getByRole('button', { name: 'Abrir no Spotify' })).toBeVisible();

    // Sem a autorização completa, a aprovação não segue.
    await judge.getByRole('button', { name: 'Aprovar e publicar' }).click();
    await expect(judge.getByText('Informe a evidência da autorização.')).toBeVisible();
    await expect(judge.getByText('Informe quem autorizou.')).toBeVisible();
    const attribution = `Letra de Autora E2E ${unique}, com autorização.`;
    await judge.getByLabel('Quem autorizou').fill('Autora E2E, titular da obra');
    await judge.getByLabel('Evidência da autorização').fill(`Arquivo ${unique}`);
    await judge.getByLabel('Atribuição exigida').fill(attribution);
    await judge.getByLabel('Território').fill('br, pt');
    await judge.getByLabel('Válida até').fill('2099-12-31');
    await judge.getByRole('checkbox', { name: /exibição da letra e da cifra/ }).check();
    await judge.getByRole('checkbox', { name: /Transposição/ }).check();
    await judge.getByRole('button', { name: 'Aprovar e publicar' }).click();
    await expect(judge.getByText('Cifra aprovada e publicada.')).toBeVisible();

    // A autorização fica à vista da moderação, com o que foi concedido.
    const recorded = judge.getByRole('region', { name: 'Autorização registrada' });
    await expect(recorded.getByText('BR, PT')).toBeVisible();
    await expect(recorded.getByText('Até 31/12/2099')).toBeVisible();
    await expect(recorded.getByText('Transposição')).toBeVisible();
    await expect(recorded.getByText('Cópia offline')).toHaveCount(0);
    await check(judge, 'case-recorded', width);

    await judge.goto('/moderation');
    const reports = judge.getByRole('list', { name: 'Denúncias abertas' });
    await expect(reports.getByText(`Letra com erro ${unique}`)).toBeVisible();
    await judge.getByRole('link', { name: 'Comunhão de Teste' }).first().click();
    await expect(judge.getByText(`Letra com erro ${unique}`)).toBeVisible();
    await judge.getByLabel('Justificativa').fill('Conferido: sem erro');
    await judge.getByRole('button', { name: 'Arquivar denúncias' }).click();
    await expect(judge.getByText('Denúncias arquivadas.')).toBeVisible();
    await judge.goto('/moderation');
    // Só vale conferir a ausência com a fila já carregada.
    await expect(judge.getByRole('heading', { name: 'Denúncias abertas' })).toBeVisible();
    await expect(judge.getByText(`Letra com erro ${unique}`)).toHaveCount(0);
    await expect(judge.getByText('Momentos e tempos alterados').first()).toBeVisible();
    await check(judge, 'queue', width);
    await context.close();

    // A cifra aprovada já aparece na biblioteca de quem a enviou.
    await page.goto('/songs');
    await page.getByLabel('Buscar por título ou artista').fill(title.toLowerCase());
    // O tempo marcado no envio já serve de filtro (RF06).
    await page.getByLabel('Tempo litúrgico').selectOption({ label: 'Advento' });
    await page.getByRole('link', { name: new RegExp(title) }).click();
    // Quem lê vê a atribuição que o titular exige, e não a evidência nem quem autorizou.
    await expect(page.getByText(`Letra de Autora E2E ${unique}, com autorização.`)).toBeVisible();
    await expect(page.getByText(`Arquivo ${unique}`)).toHaveCount(0);
    await expect(page.getByText('Autora E2E, titular da obra')).toHaveCount(0);
    // Quem lê ouve a música, mas não troca os links.
    await expect(page.getByRole('button', { name: 'Abrir no YouTube' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abrir no Spotify' })).toBeVisible();
    await expect(page.getByLabel('Link do YouTube')).toHaveCount(0);
  });
}
