import { expect, test } from '@playwright/test';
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
