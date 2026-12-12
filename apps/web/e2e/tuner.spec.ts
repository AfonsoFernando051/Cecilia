/**
 * Afinador no Chromium com o microfone falso (DEM-044, etapa 2): o navegador lê um WAV gerado
 * aqui como se fosse o microfone e o repete sem parar. Só o Chromium aceita o arquivo; nos
 * outros navegadores estes cenários não se aplicam.
 */
import { writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';
import {
  expect,
  test,
  type BrowserContext,
  type BrowserType,
  type Page,
  type Request,
} from '@playwright/test';
import { axeViolations } from './axe';

const SAMPLE_RATE = 48_000;
/** Duração com um número inteiro de ciclos nas três notas: a repetição não tem emenda. */
const SECONDS = 5;

/** WAV mono de 16 bits com uma senoide a meia escala. */
function sineWav(frequency: number): Buffer {
  const samples = SAMPLE_RATE * SECONDS;
  const data = Buffer.alloc(samples * 2);
  for (let index = 0; index < samples; index += 1) {
    const value = 0.5 * Math.sin((2 * Math.PI * frequency * index) / SAMPLE_RATE);
    data.writeInt16LE(Math.round(value * 32_767), index * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

test.skip(({ browserName }) => browserName !== 'chromium', 'microfone falso só no Chromium');

/** Um Chromium cujo microfone toca a nota pedida. */
async function microphonePlaying(
  chromium: BrowserType,
  baseURL: string | undefined,
  frequency: number,
  { allowed = true } = {},
): Promise<{ context: BrowserContext; page: Page; close: () => Promise<void> }> {
  const wav = test.info().outputPath(`${frequency}hz.wav`);
  writeFileSync(wav, sineWav(frequency));
  const browser = await chromium.launch({
    args: [
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${wav}`,
      // Sem a interface falsa, o Chromium headless recusa o microfone com NotSupportedError.
      `--use-fake-ui-for-media-stream${allowed ? '' : '=deny'}`,
    ],
  });
  const context = await browser.newContext({ baseURL });
  return { context, page: await context.newPage(), close: () => browser.close() };
}

const readingOf = (page: Page) => page.getByRole('region', { name: 'Leitura do afinador' });

test('110 Hz on the guitar reads A2 in tune, and nothing goes to the network while tuning', async ({
  playwright,
  baseURL,
}) => {
  const { context, page, close } = await microphonePlaying(playwright.chromium, baseURL, 110);
  try {
    const requests: Request[] = [];
    context.on('request', (request) => requests.push(request));
    await page.goto('/tuner');
    const reading = readingOf(page);
    await expect(reading.getByText('A2', { exact: true })).toBeVisible();
    await expect(reading.getByText('Afinado')).toBeVisible();
    await expect(reading.getByText(/^[+−]?[0-2] cents?$/)).toBeVisible();

    // Daqui em diante, só a afinação: tocar, trocar de instrumento e de referência.
    const loaded = requests.length;
    await page.getByLabel('Instrumento').selectOption({ label: 'Cromático' });
    await expect(reading.getByText('Afinado')).toBeVisible();
    await page.getByLabel('Lá de referência').selectOption({ label: '442 Hz' });
    await expect(reading.getByText('Abaixo da nota')).toBeVisible();
    await page.waitForTimeout(3000);

    expect(requests.slice(loaded).map((request) => request.url())).toEqual([]);
    // Nem antes: só documentos e arquivos da própria origem, sem nada enviado.
    const origin = new URL(baseURL ?? '').origin;
    expect(
      requests.filter((r) => r.method() !== 'GET' || new URL(r.url()).origin !== origin),
    ).toEqual([]);
  } finally {
    await close();
  }
});

test('108 Hz asks to tighten the A string', async ({ playwright, baseURL }) => {
  const { page, close } = await microphonePlaying(playwright.chromium, baseURL, 108);
  try {
    await page.goto('/tuner');
    const reading = readingOf(page);

    await expect(reading.getByText('Aperte a corda')).toBeVisible();
    await expect(reading.getByText('A2', { exact: true })).toBeVisible();
    await expect(reading.getByText(/^−3[12] cents$/)).toBeVisible();
  } finally {
    await close();
  }
});

test('41.2 Hz tunes the low E of a four-string bass', async ({ playwright, baseURL }) => {
  const { page, close } = await microphonePlaying(playwright.chromium, baseURL, 41.2);
  try {
    await page.goto('/tuner');
    await page.getByLabel('Instrumento').selectOption({ label: 'Baixo de 4 cordas' });
    const reading = readingOf(page);

    await expect(reading.getByText('E1', { exact: true })).toBeVisible();
    await expect(reading.getByText('Afinado')).toBeVisible();
  } finally {
    await close();
  }
});

test('a refused microphone explains how to allow it, without accessibility violations', async ({
  playwright,
  baseURL,
}) => {
  const { page, close } = await microphonePlaying(playwright.chromium, baseURL, 110, {
    allowed: false,
  });
  try {
    await page.goto('/tuner');
    const alert = page.getByRole('alert');

    await expect(alert.getByText('Para afinar, permita o uso do microfone.')).toBeVisible();
    await expect(alert.getByRole('button', { name: 'Permitir microfone' })).toBeVisible();
    expect(await axeViolations(page)).toEqual([]);
  } finally {
    await close();
  }
});

test('the tuner fits every width in both themes, with no accessibility violation', async ({
  playwright,
  baseURL,
}) => {
  const { page, close } = await microphonePlaying(playwright.chromium, baseURL, 108);
  try {
    for (const width of [360, 390, 768, 1024, 1440]) {
      for (const theme of ['light', 'dark'] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto('/tuner');
        await expect(page.locator('html')).toHaveClass(theme);
        await expect(readingOf(page).getByText('Aperte a corda')).toBeVisible();

        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
        expect(await axeViolations(page), `${width}px ${theme}`).toEqual([]);
        if (width === 360 || width === 1440) {
          await page.screenshot({
            path: test.info().outputPath(`tuner-${theme}-${width}.png`),
            fullPage: true,
          });
        }
      }
    }
  } finally {
    await close();
  }
});
