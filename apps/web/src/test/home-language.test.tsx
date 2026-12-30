import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { copyOf } from '@missa/sync/testing';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { DashboardScreen } from '../features/dashboard/dashboard-screen';
import { CopyNotices } from '../features/downloads/copy-notices';
import { DownloadsScreen } from '../features/downloads/downloads-screen';
import { createIndexedDbOfflineStore } from '../features/downloads/indexeddb-offline-store';
import { OfflineCopiesScreen } from '../features/downloads/offline-copies-screen';
import { SupportScreen } from '../features/support/support-screen';
import { AppShell } from '../features/shell/app-shell';
import { fakeApi, offlinePackage } from './fake-api';
import { homeData } from './home-data';
import { setLocation } from './next-navigation';
import { renderApp, type AppRender } from './render-app';
import { account, renderRealApp } from './render-real-app';
import { screenTexts } from './screen-texts';

const messages = pseudoMessages(ptBR);
const { users } = MOCK_IDS;
const DURING_THE_MASS = () => new Date('2026-12-06T13:30:00.000Z');

async function expectEverythingFromTheCatalog({ mock }: AppRender, ready: () => unknown) {
  await waitFor(ready);
  const data = await homeData(mock);
  expect(textsOutsideTheCatalog(screenTexts(), data)).toEqual([]);
}

const text = (pattern: RegExp) => () => screen.getAllByText(pattern);
const COPY_DATA = ['Missa e1', 'Missa e2', 'Missa da API', 'janeiro'];

/** Telas sem servidor: o que não se traduz é o título das cópias e a data. */
async function expectCopiesFromTheCatalog(ready: () => unknown) {
  await waitFor(ready);
  expect(textsOutsideTheCatalog(screenTexts(), COPY_DATA)).toEqual([]);
}

/** O aparelho com um repertório que vale e outro vencido. */
async function deviceWithCopies() {
  const browser = new IDBFactory();
  const openOfflineStore = (accountId: string) => createIndexedDbOfflineStore(accountId, browser);
  const store = openOfflineStore(account.id);
  for (const [id, validUntil] of [
    ['e1', '2099-01-01T12:00:00.000Z'],
    ['e2', '2020-01-01T12:00:00.000Z'],
  ] as const) {
    const kept = copyOf(id, 1);
    await store.stage({ ...kept, manifest: { ...kept.manifest, validUntil } });
    await store.commit(id, 1);
  }
  return openOfflineStore;
}

const unreachable = async () => {
  throw new ApiError('network');
};

describe('home, calendar, downloads and support in another language', () => {
  it.each([users.ana, users.bruno])('the home of %s during a mass', async (userId) => {
    const app = await renderApp(<DashboardScreen />, {
      messages,
      userId,
      clock: DURING_THE_MASS,
    });

    await expectEverythingFromTheCatalog(app, text(/Ensaio|Missa/));
  });

  it('the calendar, with a day open', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<CalendarScreen />, {
      messages,
      clock: () => new Date('2026-12-01T12:00:00.000Z'),
    });
    await user.click(await screen.findByRole('button', { name: /^6 de dezembro.*cor/ }));

    await expectEverythingFromTheCatalog(app, text(/Missa das 10h/));
  });

  it('the downloads, with a copy', async () => {
    const user = userEvent.setup();
    const app = await renderApp(<DownloadsScreen />, { messages });
    await user.click(
      (await screen.findAllByRole('button', { name: /Baixar repertório/ }))[0] as HTMLElement,
    );

    await expectEverythingFromTheCatalog(app, text(/Remover todos/));
  });

  it('the support', async () => {
    const app = await renderApp(<SupportScreen />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Chave Pix/));
  });

  it('the copies kept on the device, without a server', async () => {
    renderRealApp(
      <OfflineCopiesScreen />,
      { send: unreachable },
      { messages, openOfflineStore: await deviceWithCopies() },
    );

    await expectCopiesFromTheCatalog(text(/Missa e2/));
  });

  it('a device without copies', async () => {
    renderRealApp(<OfflineCopiesScreen />, { send: unreachable }, { messages });

    await expectCopiesFromTheCatalog(text(/Nenhuma cópia/));
  });

  it('the warning that a copy was erased', async () => {
    const browser = new IDBFactory();
    const openOfflineStore = (accountId: string) => createIndexedDbOfflineStore(accountId, browser);
    const store = openOfflineStore(account.id);
    await store.stage({ ...offlinePackage, downloadedAt: '2026-11-30T12:00:00.000Z' });
    await store.commit('e1', offlinePackage.manifest.revision);
    renderRealApp(
      <CopyNotices />,
      { send: fakeApi({ 'GET /events/e1/offline-manifest': { status: 403, body: undefined } }) },
      { messages, openOfflineStore },
    );

    await expectCopiesFromTheCatalog(() => screen.getByRole('alert'));
  });
});

describe('the application frame in another language', () => {
  it('the sidebar and the bars, for a moderator', async () => {
    setLocation('/events');
    const app = await renderApp(<AppShell>{null}</AppShell>, {
      messages,
      userId: users.carla,
      clock: DURING_THE_MASS,
    });
    await screen.findByRole('complementary');
    await screen.findAllByText(/Ensaio|Missa/);
    // Os dados são lidos antes: sem conexão o servidor simulado não os entrega.
    const data = await homeData(app.mock);
    app.mock.controls.set({ offline: true });

    await screen.findByText(/Sem conexão \(simulado\)/);
    expect(textsOutsideTheCatalog(screenTexts(), data)).toEqual([]);
  });

  it('the way back from a detail screen', async () => {
    setLocation('/events/event-sunday-mass');
    const app = await renderApp(<AppShell>{null}</AppShell>, { messages });

    await expectEverythingFromTheCatalog(
      app,
      () => screen.getAllByRole('link', { name: /Voltar para/ })[0],
    );
  });

  it('while it opens without a connection', async () => {
    renderRealApp(<AppShell>{null}</AppShell>, { send: unreachable }, { messages });

    await expectCopiesFromTheCatalog(text(/Abrir as cópias/));
  });
});
