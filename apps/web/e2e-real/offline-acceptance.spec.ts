/**
 * Aceite web da DEM-021, com API real em PostgreSQL: baixar, fechar o navegador de verdade
 * (o perfil fica em disco), reabrir sem rede, navegar e transpor. A cópia vencida é
 * bloqueada, e uma atualização que falha preserva a última cópia válida.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type BrowserContext } from '@playwright/test';
import {
  copiesOnDevice,
  joinMinistry,
  offlineShellReady,
  publishSetlistAndInvite,
  signUp,
  SONG,
} from './journeys';
import { cutNetwork, restoreNetwork } from './network';

const EVENT = 'Missa do aceite';
const EIGHT_DAYS_MS = 8 * 24 * 60 * 60 * 1000;

test('a downloaded setlist opens after restarting the browser with no network (DEM-021)', async ({
  page: coordinator,
  baseURL,
  browserName,
  playwright,
}) => {
  const unique = `${Date.now()}`;
  const profile = mkdtempSync(join(tmpdir(), 'missa-profile-'));
  const launch = () =>
    playwright[browserName].launchPersistentContext(profile, {
      baseURL,
      viewport: { width: 390, height: 844 },
    });
  let device: BrowserContext | undefined;

  try {
    await signUp(coordinator, 'Coordenação do aceite', `aceite-coord-${unique}@example.test`);
    const code = await publishSetlistAndInvite(coordinator, {
      ministry: 'Coro do aceite',
      eventTitle: EVENT,
      date: '2027-01-10',
    });

    // 1. O músico baixa o repertório e fecha o navegador.
    device = await launch();
    const online = await device.newPage();
    await signUp(online, 'Músico do aceite', `aceite-musico-${unique}@example.test`);
    await joinMinistry(online, code);
    await online.goto('/downloads');
    await online.getByRole('button', { name: 'Baixar repertório' }).click();
    await expect(online.getByText(/Baixado · revisão 1/)).toBeVisible();
    await offlineShellReady(online);
    await device.close();

    // 2. Reabre sem rede: a cópia válida abre, navega e transpõe.
    device = await launch();
    await cutNetwork(device, browserName);
    const offline = await device.newPage();
    await offline.goto('/');
    await expect(offline).toHaveURL(/\/offline$/);
    await expect(offline.getByText(EVENT)).toBeVisible();
    await offline.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(offline.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(offline.getByText('Cópia baixada')).toBeVisible();
    const openedAt = offline.url();
    await offline.getByRole('button', { name: 'Subir meio tom' }).click();
    await expect(offline.getByText(/Tom pessoal/)).toBeVisible();
    await offline.getByRole('link', { name: 'Sair do modo músico' }).click();
    await expect(offline.getByText(EVENT)).toBeVisible();

    // 3. Passados mais de sete dias sem rede, a cópia vence e não abre.
    await offline.clock.setFixedTime(new Date(Date.now() + EIGHT_DAYS_MS));
    await offline.reload();
    await expect(offline.getByText(/Cópia vencida em/)).toBeVisible();
    await expect(offline.getByText(/Conecte-se para renovar/)).toBeVisible();
    await expect(offline.getByRole('link', { name: 'Abrir modo músico' })).toHaveCount(0);
    // Quem conhece o endereço do modo músico também não passa da cópia vencida.
    await offline.goto(openedAt);
    await expect(offline.getByText(/Cópia baixada vencida/)).toBeVisible();
    await expect(offline.getByRole('heading', { level: 1, name: SONG })).toHaveCount(0);
    await device.close();

    // 4. Com rede, mas com uma atualização adulterada, a cópia anterior continua válida.
    device = await launch();
    await restoreNetwork(device);
    const reconnected = await device.newPage();
    let tamperedAnswers = 0;
    await reconnected.route('**/offline-manifest?purpose=download', async (route) => {
      // O corte de rede mais adiante pode pegar uma nova tentativa no meio.
      const response = await route.fetch().catch(() => null);
      if (!response) return route.abort();
      const body = (await response.json()) as { payloads: Record<string, string> };
      for (const versionId of Object.keys(body.payloads)) body.payloads[versionId] += '\n{c: x}';
      tamperedAnswers += 1;
      await route.fulfill({ response, json: body });
    });
    await reconnected.goto('/downloads');
    await expect.poll(() => tamperedAnswers).toBeGreaterThan(0);
    await expect(
      reconnected.getByText(/A cópia anterior \(revisão 1\) continua disponível/),
    ).toBeVisible();
    expect(await copiesOnDevice(reconnected)).toBe(1);
    await cutNetwork(device, browserName);
    await reconnected.goto('/offline');
    await reconnected.getByRole('link', { name: 'Abrir modo músico' }).click();
    await expect(reconnected.getByRole('heading', { level: 1, name: SONG })).toBeVisible();
    await expect(reconnected.getByText('Cópia baixada')).toBeVisible();
  } finally {
    // O repasse é um só para a suíte inteira: não deixar cortado para o próximo teste.
    if (device) await restoreNetwork(device).catch(() => undefined);
    await device?.close().catch(() => undefined);
    rmSync(profile, { recursive: true, force: true });
  }
});
