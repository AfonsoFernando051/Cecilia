/** O evento que se repete, cada data com o próprio repertório (BR42, BR43). */
import { expect, test } from '@playwright/test';
import { axeViolations } from './axe';
import { useDemoClock } from './demo-clock';
import { chooseMinistry } from './choose-ministry';

const TITLE = 'Missa de sexta';

for (const { width, scheme } of [
  { width: 390, scheme: 'light' },
  { width: 1440, scheme: 'dark' },
] as const) {
  test(`repeats a mass every friday at ${width}px in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width, height: 900 });
    const main = page.getByRole('main');
    const wide = width >= 1024;
    const nav = page.getByRole('navigation', { name: wide ? 'Principal' : 'Seções' });
    // Recarregar apagaria a demonstração: a navegação é pelos links.
    const section = (label: string) => nav.getByRole('link', { name: label }).click();
    const secondary = async (label: string) => {
      if (!wide) await section('Perfil');
      const area = wide ? nav : page.getByRole('navigation', { name: 'Mais seções' });
      await area.getByRole('link', { name: label }).click();
    };
    // Na tela estreita, a do evento troca as seções pelo "Voltar para Eventos".
    const toEvents = () =>
      wide ? section('Eventos') : page.getByRole('link', { name: 'Voltar para Eventos' }).click();
    const check = async (name: string) => {
      expect(await axeViolations(page), name).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      await page.screenshot({
        path: test.info().outputPath(`${name}-${width}.png`),
        fullPage: true,
      });
    };

    await useDemoClock(page);
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Ana Ribeiro/ }).click();
    await chooseMinistry(page);
    await page.getByRole('link', { name: 'Novo evento' }).click();

    // Toda sexta às 17h, a partir de 04/12/2026, a primeira sexta depois do relógio.
    await main.getByLabel('Título').fill(TITLE);
    await main.getByLabel('Data', { exact: true }).fill('2026-12-04');
    await main.getByLabel('Horário', { exact: true }).fill('17:00');
    await main.getByLabel('Local').fill('Igreja matriz (fictícia)');
    await main.getByLabel('Repetir', { exact: true }).selectOption({ label: 'Personalizar…' });
    const custom = main.getByRole('group', { name: 'Personalizar…' });
    await expect(custom.getByRole('checkbox', { name: 'sexta-feira' })).toBeChecked();
    await check('custom');
    await main
      .getByLabel('Repetir', { exact: true })
      .selectOption({ label: 'Toda semana na sexta-feira' });
    await expect(main.getByRole('button', { name: 'Adicionar outra data' })).toBeHidden();
    await expect(custom).toBeHidden();
    // Sem o painel, a página encolhe e rola sozinha; um clique por coordenada nesse instante se
    // perdia no Firefox da CI. O teclado envia o formulário onde quer que o botão esteja.
    await main.getByRole('button', { name: 'Criar evento' }).press('Enter');

    // A primeira data abre com a regra à vista.
    await expect(main.getByRole('heading', { level: 1, name: TITLE })).toBeVisible();
    await expect(main.getByText('Toda semana na sexta-feira, às 17:00')).toBeVisible();
    await check('occurrence');

    // Cada sexta é um evento da agenda.
    await toEvents();
    await expect(main.getByRole('link', { name: new RegExp(TITLE) })).not.toHaveCount(0);
    expect(await main.getByRole('link', { name: new RegExp(TITLE) }).count()).toBeGreaterThan(10);

    // Esta e as seguintes, a partir da terceira sexta: passa para as 19h.
    await main
      .getByRole('link', { name: new RegExp(`18 de dezembro ${TITLE}`) })
      .first()
      .click();
    await expect(main.getByText('Sexta-feira, 18 de dezembro')).toBeVisible();
    await main.getByRole('button', { name: 'Mais ações do evento' }).click();
    await main.getByRole('button', { name: 'Mudar a repetição' }).click();
    await expect(
      main.getByText(/Vale a partir de 18 de dezembro\. As datas anteriores não mudam/),
    ).toBeVisible();
    await check('change');
    await main.getByLabel('Horário', { exact: true }).fill('19:00');
    await main.getByRole('button', { name: 'Salvar a repetição' }).click();
    await expect(main.getByText('Toda semana na sexta-feira, às 19:00')).toBeVisible();

    // Depois dos 90 dias, as sextas aparecem no calendário como previstas.
    await toEvents();
    await secondary('Calendário');
    for (let month = 0; month < 4; month += 1) {
      await main.getByRole('button', { name: 'Próximo mês' }).click();
    }
    await expect(main.getByRole('heading', { level: 2, name: 'Março de 2027' })).toBeVisible();
    await main.getByRole('button', { name: /^5 de março.*1 data prevista$/ }).click();
    const foreseen = main.getByRole('list', { name: 'Datas previstas' });
    await expect(foreseen.getByText(TITLE)).toBeVisible();
    await expect(foreseen.getByText('Prevista')).toBeVisible();
    await check('calendar');
  });
}
