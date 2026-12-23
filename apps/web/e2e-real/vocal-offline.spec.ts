/**
 * Treino vocal sem rede (DEM-107, BR50): depois de uma visita com conexão, com o navegador
 * reiniciado de verdade (o perfil fica em disco) e sem rede, o /vocal abre dentro da entrada
 * offline, passa de uma tela à outra e o exercício corre.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type BrowserContext } from '@playwright/test';
import { check } from './accessible';
import { chromiumLaunch } from './chromium-launch';
import { offlineShellReady, signUp } from './journeys';
import { cutNetwork, restoreNetwork, serverBackToNormal } from './network';

test.afterEach(serverBackToNormal);

test('the vocal training and the metronome run after restarting the browser with no network (BR50)', async ({
  baseURL,
  browserName,
  playwright,
}) => {
  const profile = mkdtempSync(join(tmpdir(), 'missa-profile-'));
  const launch = () =>
    playwright[browserName].launchPersistentContext(profile, {
      ...chromiumLaunch(browserName),
      baseURL,
      viewport: { width: 390, height: 844 },
    });
  let device: BrowserContext | undefined;

  try {
    // 1. Uma visita com rede, sem abrir o Treino vocal, basta.
    device = await launch();
    const online = await device.newPage();
    await signUp(online, 'Voz sem rede', `vocal-offline-${Date.now()}@example.test`);
    await offlineShellReady(online);
    await device.close();

    // 2. Reabre sem rede: a lista e as telas dela abrem do que ficou no aparelho.
    device = await launch();
    await cutNetwork(device, browserName);
    const offline = await device.newPage();
    const heading = (name: string | RegExp) => offline.getByRole('heading', { level: 1, name });
    await offline.goto('/vocal');
    await expect(offline).toHaveURL(/\/offline\?vocal=$/);
    await expect(heading('Treino vocal')).toBeVisible();
    await check(offline, 'vocal-offline', 390);

    await offline.getByRole('link', { name: /Vibrato/ }).click();
    await expect(heading('Vibrato')).toBeVisible();
    await offline.getByRole('link', { name: 'Voltar' }).click();

    await offline.getByRole('link', { name: /Sirene/ }).click();
    await expect(heading(/Sirene/)).toBeVisible();
    await offline.getByRole('button', { name: 'Começar' }).click();
    await expect(offline.getByRole('button', { name: 'Pausar' })).toBeVisible();

    // 3. O endereço de um exercício também abre direto, e a volta chega aos repertórios.
    await offline.goto('/vocal/span');
    await expect(heading('Minha extensão')).toBeVisible();
    await offline.getByRole('link', { name: 'Voltar' }).click();
    await expect(heading('Treino vocal')).toBeVisible();
    await offline.getByRole('link', { name: 'Voltar' }).click();
    await expect(offline).toHaveURL(/\/offline$/);
    await expect(offline.getByRole('link', { name: 'Treino vocal' })).toBeVisible();

    // 4. O metrônomo tem documento próprio, como o afinador (BR55).
    await offline.getByRole('link', { name: 'Abrir o metrônomo' }).click();
    await expect(heading('Metrônomo')).toBeVisible();
    await offline.getByRole('button', { name: 'Começar' }).click();
    await expect(offline.locator('.metronome-beat[data-now]')).toHaveCount(1);
    await offline.getByRole('link', { name: 'Voltar' }).click();
    await expect(offline).toHaveURL(/\/offline$/);
  } finally {
    // O repasse é um só para a suíte inteira: não deixar cortado para o próximo teste.
    if (device) await restoreNetwork(device).catch(() => undefined);
    await device?.close().catch(() => undefined);
    rmSync(profile, { recursive: true, force: true });
  }
});
