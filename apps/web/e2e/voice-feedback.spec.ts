/**
 * O retorno pela voz no Treino vocal, com o microfone falso do Chromium a tocar uma voz sintética
 * (DEM-109): o app diz se a nota está no lugar, mede o vibrato e não manda nada à rede.
 */
import { writeFileSync } from 'node:fs';
import { syntheticVoice, vibratoAt } from '@missa/chords/testing';
import { expect, test, type BrowserType, type Page } from '@playwright/test';
import { axeViolations } from './axe';
import { chromiumMicrophoneArgs, wavOf } from './fake-microphone';

test.skip(({ browserName }) => browserName !== 'chromium', 'microfone falso só no Chromium');

const SOL_3 = 55;
const FIND_NOTE = { track: 'Afinação', level: 'Nível 1', exercise: 'Ache a nota' };
const FREE_VIBRATO = { track: 'Vibrato', level: 'Nível 3', exercise: 'Reto e solto' };

async function singerAt(
  chromium: BrowserType,
  baseURL: string | undefined,
  pitchAt: (second: number) => number,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const wav = test.info().outputPath('voice.wav');
  writeFileSync(wav, wavOf(syntheticVoice({ pitchAt, seconds: 10 }).map((block) => block.samples)));
  const browser = await chromium.launch({ args: chromiumMicrophoneArgs(wav) });
  const { storageState } = test.info().project.use;
  const context = await browser.newContext({
    baseURL,
    ...(storageState === undefined ? {} : { storageState }),
    viewport: { width: 390, height: 844 },
  });
  return { page: await context.newPage(), close: () => browser.close() };
}

/** Entra, abre o exercício no andamento rápido e liga o microfone. */
async function startListening(
  page: Page,
  { track, level, exercise }: { track: string; level: string; exercise: string },
) {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: /Carla Souza/ }).click();
  // A sessão da demonstração vive na memória da página: chega-se ao exercício pelos links.
  await page.getByRole('link', { name: 'Treino vocal' }).first().click();
  await page.getByRole('link', { name: new RegExp(`^${track}`) }).click();
  await page.getByText(level, { exact: true }).click();
  await page.getByRole('link', { name: new RegExp(exercise) }).click();
  await page.getByText('Rápido', { exact: true }).click();
  await page.getByRole('button', { name: 'Usar o microfone' }).click();
  await expect(page.getByText(/Microfone ligado/)).toBeVisible();
  expect(await axeViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Começar' }).click();
}

test('says the note is in place, and nothing goes to the network while singing', async ({
  playwright,
  baseURL,
}) => {
  const { page, close } = await singerAt(playwright.chromium, baseURL, () => SOL_3 + 0.1);
  try {
    await startListening(page, FIND_NOTE);
    const requests: string[] = [];
    page.on('request', (request) => {
      // O ícone da aba o navegador busca quando quer; nada mais pode sair.
      if (new URL(request.url()).pathname !== '/icon.png') requests.push(request.url());
    });

    await expect(page.getByText('No lugar', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('1 de 1 nota no lugar.')).toBeVisible({ timeout: 10_000 });
    expect(await axeViolations(page)).toEqual([]);
    expect(requests).toEqual([]);
  } finally {
    await close();
  }
});

test('says when the voice is below the note', async ({ playwright, baseURL }) => {
  const { page, close } = await singerAt(playwright.chromium, baseURL, () => SOL_3 - 0.8);
  try {
    await startListening(page, FIND_NOTE);
    await expect(page.getByText('Um pouco abaixo', { exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(/^0 de 1 nota no lugar/)).toBeVisible({ timeout: 10_000 });
  } finally {
    await close();
  }
});

test('measures the vibrato', async ({ playwright, baseURL }) => {
  const { page, close } = await singerAt(playwright.chromium, baseURL, vibratoAt(SOL_3, 60, 5.5));
  try {
    await startListening(page, FREE_VIBRATO);
    await expect(page.getByText(/^Vibrato de 5,[3-7] ondas por segundo/)).toBeVisible({
      timeout: 15_000,
    });
  } finally {
    await close();
  }
});
