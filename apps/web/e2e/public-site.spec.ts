import { expect, test, type Browser } from '@playwright/test';
import { axeViolations } from './axe';

const meta = (html: string, name: string) =>
  html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];

test('the presentation is readable in the HTML, before any script', async ({ request }) => {
  const html = await (await request.get('/about')).text();

  expect(html).toContain('<title>Cecília: cifras e repertório para a missa</title>');
  expect(html).toContain('O repertório da missa, no tom certo');
  expect(html).toContain('<link rel="canonical" href="https://appcecilia.com.br/about"');
});

test('a sent link has a title, a description and an image', async ({ request }) => {
  for (const path of ['/', '/about', '/invite', '/shared-setlist']) {
    const html = await (await request.get(path)).text();
    expect(meta(html, 'og:title'), path).toBeTruthy();
    expect(new URL(meta(html, 'og:url') ?? '').href, path).toBe(`https://appcecilia.com.br${path}`);
    expect(meta(html, 'og:image:width')).toBe('1200');
    expect(meta(html, 'og:image:height')).toBe('630');
    expect(meta(html, 'twitter:image')).toEqual(meta(html, 'og:image'));
    const tagged = await (await request.get(`${path}?utm_source=test#private-example`)).text();
    expect(meta(tagged, 'og:url')).toEqual(meta(html, 'og:url'));
    expect(meta(html, 'og:description'), path).toContain('repertório da missa');
    expect(meta(html, 'og:image'), path).toContain('https://appcecilia.com.br/opengraph-image');
  }
  const image = await request.get('/opengraph-image.png');
  expect(image.headers()['content-type']).toBe('image/png');
});

test('only the production address is open to search engines', async ({ request }) => {
  const robots = async (host: string) =>
    (await request.get('/robots.txt', { headers: { host } })).text();

  expect(await robots('appcecilia.com.br')).toContain('Allow: /');
  expect(await robots('cecilia-homolog.fly.dev')).toMatch(/Disallow: \/\s*$/);
  expect(await (await request.get('/sitemap.xml')).text()).toContain(
    '<loc>https://appcecilia.com.br/about</loc>',
  );
});

test('the song lists are readable in the HTML, with no account and no chord sheet', async ({
  request,
}) => {
  const html = await (await request.get('/musicas/entrada')).text();

  expect(html).toContain('<title>Cantos de entrada para a missa · Cecília</title>');
  expect(html).toContain('<link rel="canonical" href="https://appcecilia.com.br/musicas/entrada"');
  expect(meta(html, 'og:title')).toContain('Cantos de entrada para a missa');
  expect(meta(html, 'description')).toContain('título, artista e tom original');
  expect(html).toContain('Caminho de Vigília');
  expect(html).not.toMatch(/\{title:|chordPro/);
  expect(await (await request.get('/sitemap.xml')).text()).toContain(
    '<loc>https://appcecilia.com.br/musicas/entrada</loc>',
  );
});

test('an address that is not a list answers as not found, in Portuguese', async ({ request }) => {
  for (const path of [
    '/musicas/nao-existe',
    '/musicas/entrada?pagina=99',
    '/musicas/entrada?pagina=x',
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(await response.text()).toContain('Lista não encontrada');
  }
});

test('from the presentation to a song list, and on to a new account', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('link', { name: 'Ver os cantos' }).click();
  await expect(page).toHaveURL('/musicas');
  await page.getByRole('link', { name: 'Entrada', exact: true }).click();
  await expect(page).toHaveURL('/musicas/entrada');
  await expect(page.getByText('Caminho de Vigília')).toBeVisible();
  await page.getByRole('link', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/sign-up');
});

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 1440, theme: 'dark' },
] as const) {
  test(`the song lists at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    for (const path of ['/musicas', '/musicas/entrada']) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveClass(new RegExp(theme));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(width);
      expect(await axeViolations(page), path).toEqual([]);
      await page.screenshot({
        path: test.info().outputPath(`${path.split('/').at(-1)}-${theme}-${width}.png`),
        fullPage: true,
      });
    }
  });
}

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 390, theme: 'dark' },
  { width: 768, theme: 'light' },
  { width: 1024, theme: 'dark' },
  { width: 1440, theme: 'light' },
] as const) {
  test(`the presentation at ${width}px in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/about');
    await expect(page.locator('html')).toHaveClass(new RegExp(theme));

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    expect(await axeViolations(page)).toEqual([]);
    await page.screenshot({
      path: test.info().outputPath(`about-${theme}-${width}.png`),
      fullPage: true,
    });
  });
}

test('from the sign-in to the presentation, and on to a new account', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Conheça o Cecília' }).click();
  await expect(page).toHaveURL('/about');
  await page.getByRole('link', { name: 'Criar conta' }).first().click();
  await expect(page).toHaveURL('/sign-up');
});

test('loads both screenshots for every preview palette and mode', async ({ page }) => {
  await page.goto('/about');
  const preview = page.getByRole('figure');
  const colors = preview.getByRole('combobox', { name: 'Cores' });
  await expect(colors.getByRole('option')).toHaveCount(5);
  for (const palette of ['cecilia', 'orange', 'green', 'teal', 'classic']) {
    await colors.selectOption(palette);
    for (const mode of ['Claro', 'Escuro']) {
      await preview.getByRole('button', { name: mode }).click();
      const images = preview.getByRole('img');
      await expect
        .poll(() =>
          images.evaluateAll((nodes) =>
            nodes.map(
              (node) => node instanceof HTMLImageElement && node.complete && node.naturalWidth,
            ),
          ),
        )
        .toEqual([1280, 390]);
    }
  }
  await preview.screenshot({ path: test.info().outputPath('classic-dark.png') });
});

test('plays the demonstration and seeks to musician mode', async ({ page }) => {
  await page.goto('/about');
  const video = page.getByLabel('Demonstração do Cecília');
  await video.scrollIntoViewIfNeeded();
  await video.evaluate(async (element: HTMLVideoElement) => {
    await element.play();
    element.currentTime = 20;
  });
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime))
    .toBeGreaterThan(20);
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.videoWidth))
    .toBe(1280);
});

test('mobile visitors can reach web access directly from the presentation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/about');
  await page.getByRole('link', { name: 'Ver opções de acesso' }).click();
  const access = page.getByRole('region', { name: 'Acesse o Cecília' });
  await expect(access).toBeInViewport();
  await expect(access.getByRole('link', { name: 'Criar conta' })).toHaveAttribute(
    'href',
    '/sign-up',
  );
  await access.getByRole('link', { name: 'Entrar pelo navegador' }).click();
  await expect(page).toHaveURL('/sign-in');
});

async function publicPageWithoutScripts(browser: Browser, baseURL: string | undefined) {
  // No Firefox, desativar o motor impede o Playwright de abrir a aba.
  // A CSP da resposta de teste bloqueia tanto scripts inline quanto externos.
  const firefox = browser.browserType().name() === 'firefox';
  const page = await browser.newPage({
    baseURL,
    javaScriptEnabled: firefox,
    viewport: { width: 360, height: 800 },
  });
  if (firefox) {
    await page.route('**/*', async (route) => {
      if (route.request().resourceType() !== 'document') return route.continue();
      const response = await route.fetch();
      const headers = response.headers();
      headers['content-security-policy'] = [headers['content-security-policy'], "script-src 'none'"]
        .filter(Boolean)
        .join(', ');
      await route.fulfill({ response, headers });
    });
  }
  return page;
}

test('mobile help works without JavaScript or a session', async ({ browser, baseURL }) => {
  const page = await publicPageWithoutScripts(browser, baseURL);
  try {
    await page.goto('/about');
    await page.getByRole('link', { name: 'Ver tutoriais' }).click();
    await expect(page).toHaveURL(/\/about#ajuda$/);
    const help = page.getByRole('region', { name: 'Ajuda do Cecília' });
    await expect(help).toBeInViewport();
    for (const title of [
      'Montar o primeiro repertório',
      'Transpor uma cifra',
      'Convidar para o ministério',
      'Usar o modo músico',
    ]) {
      const summary = help.locator('summary').filter({ hasText: title });
      await summary.click();
      await expect(summary.locator('..').getByRole('list')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        360,
      );
      await summary.press('Enter');
      await expect(summary.locator('..').getByRole('list')).toBeHidden();
    }
  } finally {
    await page.close();
  }
});

test('public guides are readable on mobile without a session or scripts', async ({
  browser,
  baseURL,
  request,
}) => {
  const page = await publicPageWithoutScripts(browser, baseURL);
  try {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const slug of ['repertorio-para-missa', 'ensaio-ministerio-de-musica', 'transpor-cifra']) {
      const path = '/guias/' + slug;
      const canonical = 'https://appcecilia.com.br' + path;
      expect(sitemap).toContain('<loc>' + canonical + '</loc>');
      const response = await page.goto(path + '?utm_source=teste');
      expect(response?.status()).toBe(200);
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', canonical);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
      const heading = await page.getByRole('heading', { level: 1 }).innerText();
      expect(await page.title()).toContain(heading);
      titles.add(heading);
      const description = await page.locator('meta[name=description]').getAttribute('content');
      expect(description).toBeTruthy();
      descriptions.add(description ?? '');
      await expect(page.getByRole('article')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Criar conta' })).toHaveAttribute(
        'href',
        '/sign-up',
      );
      await expect(page.getByRole('link', { name: 'Já tenho conta' })).toHaveAttribute(
        'href',
        '/sign-in',
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        360,
      );
    }
    expect(titles.size).toBe(3);
    expect(descriptions.size).toBe(3);
    expect((await request.get('/guias/inexistente')).status()).toBe(404);
  } finally {
    await page.close();
  }
});

test('a reader can follow the guide index and start without seeing the private catalog', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/about#guias');
  const index = page.getByRole('navigation', { name: 'Guias para músicos' });
  await expect(index).toBeInViewport();
  await index.getByRole('link', { name: 'Como montar um repertório para a missa' }).click();
  await expect(page).toHaveURL('/guias/repertorio-para-missa');
  const related = page.getByRole('navigation', { name: 'Continue lendo' });
  await expect(related.getByRole('link')).toHaveCount(2);
  await expect(page.locator('a[href^="/songs"]')).toHaveCount(0);
  expect(await axeViolations(page)).toEqual([]);
  await related.getByRole('link', { name: 'Como transpor uma cifra para outro tom' }).click();
  await expect(page).toHaveURL('/guias/transpor-cifra');
  await page.getByRole('link', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL('/sign-up');
});

test('visitors transpose locally and leave no sheet after reload', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/about');
  await page.getByRole('link', { name: 'Abrir transpositor' }).click();
  await expect(page).toHaveURL('/transpositor');
  expect(await (await request.get('/sitemap.xml')).text()).toContain(
    '<loc>https://appcecilia.com.br/transpositor</loc>',
  );
  const input = page.getByLabel('Cifra original');
  await expect(input).toBeEditable();
  const marker = 'textoLocal134';
  let leaked = false;
  page.on('request', (req) => {
    if (req.url().includes(marker) || req.postData()?.includes(marker)) leaked = true;
  });
  await input.fill('[D/F#]' + marker);
  await page.getByRole('button', { name: 'Subir um semitom' }).click();
  await page.getByRole('button', { name: 'Subir um semitom' }).click();
  await expect(page.getByLabel('Cifra transposta')).toHaveValue('[E/G#]' + marker);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(
    await page.evaluate(
      (value) =>
        [localStorage, sessionStorage].some((storage) => JSON.stringify(storage).includes(value)),
      marker,
    ),
  ).toBe(false);
  expect(await axeViolations(page)).toEqual([]);
  await page.reload();
  await expect(input).toBeEditable();
  await expect(input).toHaveValue('');
  // Conferido na página recarregada, como o buscador a lê: quem clica antes de a apresentação
  // terminar de carregar fica também com o endereço dela, até recarregar.
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
    'href',
    'https://appcecilia.com.br/transpositor',
  );
  expect(leaked).toBe(false);
  await page.getByRole('link', { name: 'Como transpor uma cifra' }).click();
  await expect(page.getByRole('link', { name: 'Abrir transpositor' })).toHaveAttribute(
    'href',
    '/transpositor',
  );
});

test('mobile transposer preserves chord separators, accidentals and the original sheet', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/transpositor');
  const source = page.getByLabel('Cifra original');
  const result = page.getByLabel('Cifra transposta');
  await expect(source).toBeEditable();
  const original = 'Tom: C\n[Intro] (C)\n|C/E|\nC - C\n[C]texto de teste';
  await source.fill(original);
  await page.getByRole('button', { name: 'Subir um semitom' }).click();
  await expect(result).toHaveValue('Tom: C#\n[Intro] (C#)\n|C#/F|\nC# - C#\n[C#]texto de teste');
  await page.getByLabel('Acidentes').selectOption('flats');
  await expect(result).toHaveValue('Tom: Db\n[Intro] (Db)\n|Db/F|\nDb - Db\n[Db]texto de teste');
  await expect(source).toHaveValue(original);
  await page.getByRole('button', { name: 'Voltar ao original' }).click();
  await expect(result).toHaveValue(original);
  await page.getByRole('button', { name: 'Limpar' }).click();
  await expect(source).toHaveValue('');
  await expect(result).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Copiar resultado' })).toBeDisabled();
});

test('calculates capo positions without an account on a narrow screen', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/about');
  await page.getByRole('link', { name: 'Abrir calculadora' }).click();
  await expect(page).toHaveURL('/capotraste');
  // Na página recarregada, como o buscador a lê (o mesmo caso do transpositor, acima).
  await page.reload();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://appcecilia.com.br/capotraste',
  );
  expect(await (await request.get('/sitemap.xml')).text()).toContain('/capotraste</loc>');
  await page.getByLabel('Formas que quero tocar').selectOption('G');
  await expect(page.getByRole('status')).toContainText('7ª casa');
  await page.getByLabel('Tom que soa').selectOption('Bm');
  await page.getByRole('button', { name: /2ª casa.*Am/ }).press('Enter');
  await expect(page.getByRole('status')).toContainText('formas de Am');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await axeViolations(page)).toEqual([]);
});
