/**
 * Afinador sem rede (DEM-044, BR27): uma visita com conexão instala a entrada offline, que
 * agora guarda também o afinador; com o navegador reiniciado de verdade (o perfil fica em
 * disco) e sem rede, o /tuner abre e escuta. No Chromium o microfone toca um WAV gerado; no
 * Firefox, o tom falso do próprio navegador.
 */
import { chromiumLaunch } from './chromium-launch';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { chromiumMicrophoneArgs, sineWav } from '../e2e/fake-microphone';
import { offlineShellReady } from './journeys';
import { cutNetwork, restoreNetwork, serverBackToNormal } from './network';

test.afterEach(serverBackToNormal);

const readingOf = (page: Page) => page.getByRole('region', { name: 'Leitura do afinador' });

/** O worker guardou a página do afinador e o processador de áudio dela. */
const tunerKept = (page: Page) =>
  page.evaluate(
    async () => !!(await caches.match('/tuner')) && !!(await caches.match('/tuner-worklet.js')),
  );

test('the tuner opens after restarting the browser with no network, and listens (BR27)', async ({
  baseURL,
  browserName,
  playwright,
}) => {
  test.skip(browserName === 'webkit', 'sem microfone falso no WebKit');
  const profile = mkdtempSync(join(tmpdir(), 'missa-profile-'));
  const wav = test.info().outputPath('110hz.wav');
  writeFileSync(wav, sineWav(110));
  const launch = () =>
    playwright[browserName].launchPersistentContext(profile, {
      ...chromiumLaunch(browserName),
      baseURL,
      viewport: { width: 390, height: 844 },
      ...(browserName === 'chromium'
        ? { args: chromiumMicrophoneArgs(wav) }
        : {
            firefoxUserPrefs: {
              'media.navigator.streams.fake': true,
              'media.navigator.permission.disabled': true,
            },
          }),
    });
  let device: BrowserContext | undefined;

  try {
    // 1. Uma visita com rede, sem conta, instala a entrada offline com o afinador.
    device = await launch();
    const online = await device.newPage();
    await online.goto('/tuner');
    await expect(online.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible();
    await offlineShellReady(online);
    await expect.poll(() => tunerKept(online)).toBe(true);
    await device.close();

    // 2. Reabre sem rede: o afinador abre, escuta e volta para onde foi aberto.
    device = await launch();
    await cutNetwork(device, browserName);
    const offline = await device.newPage();
    await offline.goto('/tuner?back=%2Foffline');
    await expect(offline.getByRole('heading', { level: 1, name: 'Afinador' })).toBeVisible();
    if (browserName === 'chromium') {
      await expect(readingOf(offline).getByText('A2', { exact: true })).toBeVisible();
      await expect(readingOf(offline).getByText('Afinado')).toBeVisible();
    } else {
      // O tom falso do Firefox não é corda de violão: no modo cromático ele vira uma nota.
      await offline.getByLabel('Instrumento').selectOption({ label: 'Cromático' });
      // Na reabertura o Firefox pode exigir um gesto antes de iniciar o AudioContext.
      const note = readingOf(offline).getByText(/^[A-G]#?\d$/);
      const start = readingOf(offline).getByRole('button', { name: 'Começar a afinar' });
      const deadline = Date.now() + 20_000;
      await expect(note.or(start)).toBeVisible({ timeout: 20_000 });
      if (await start.isVisible()) await start.click();
      await expect(note).toBeVisible({ timeout: Math.max(1, deadline - Date.now()) });
    }
    await offline.getByRole('link', { name: 'Voltar' }).click();
    await expect(offline).toHaveURL(/\/offline$/);
  } finally {
    // O repasse é um só para a suíte inteira: não deixar cortado para o próximo teste.
    if (device) await restoreNetwork(device).catch(() => undefined);
    await device?.close().catch(() => undefined);
    rmSync(profile, { recursive: true, force: true });
  }
});
