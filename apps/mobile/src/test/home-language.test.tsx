import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { createInMemoryOfflineStore } from '@missa/sync';
import { copyOf } from '@missa/sync/testing';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { EffectCallback } from 'react';
import TabsLayout from '../app/(tabs)/_layout';
import { CalendarScreen } from '../features/calendar/calendar-screen';
import { DownloadsScreen } from '../features/downloads/downloads-screen';
import { OfflineLibrary } from '../features/downloads/offline-library';
import { HomeScreen } from '../features/home/home-screen';
import { SupportScreen } from '../features/support/support-screen';
import { homeData } from './home-data';
import { renderApp } from './render-app';
import { screenTexts } from './screen-texts';

// As abas de verdade precisam do navegador; aqui bastam os títulos que o app dá a elas.
jest.mock('expo-router', () => {
  const { createElement, useEffect } = require('react');
  const { Text } = require('react-native');
  const Tabs = ({ children }: { children: unknown }) => children;
  Tabs.Screen = ({ options }: { options: { title: string } }) =>
    createElement(Text, null, options.title);
  return {
    useRouter: () => require('./router-mock').router,
    useFocusEffect: (effect: EffectCallback) => useEffect(effect, [effect]),
    Tabs,
  };
});

const messages = pseudoMessages(ptBR);
const { users } = MOCK_IDS;
const DURING_THE_MASS = () => new Date('2026-12-06T13:30:00.000Z');

async function expectEverythingFromTheCatalog(
  { mock }: { mock: MockApiClient },
  ready: () => unknown,
) {
  await waitFor(ready);
  const data = await homeData(mock);
  expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), data)).toEqual([]);
}

const text = (pattern: RegExp) => () => screen.getAllByText(pattern);
const press = async (name: RegExp) =>
  fireEvent.press(
    (await screen.findAllByRole('button', { name }))[0] as Parameters<typeof fireEvent.press>[0],
  );

describe('home, calendar, downloads and support in another language', () => {
  it.each([users.ana, users.bruno])('the home of %s during a mass', async (userId) => {
    const app = await renderApp(<HomeScreen />, { messages, userId, clock: DURING_THE_MASS });

    await expectEverythingFromTheCatalog(app, text(/Ensaio|Missa/));
  });

  it('the calendar, with a day open', async () => {
    const app = await renderApp(<CalendarScreen />, {
      messages,
      clock: () => new Date('2026-12-01T12:00:00.000Z'),
    });
    await press(/^6 de dezembro.*cor/);

    await expectEverythingFromTheCatalog(app, text(/Missa das 10h/));
  });

  it('the downloads, with a copy', async () => {
    const app = await renderApp(<DownloadsScreen />, { messages });
    await press(/Baixar repertório/);

    await expectEverythingFromTheCatalog(app, () =>
      screen.getByRole('button', { name: /Remover todos/ }),
    );
  });

  it('the support', async () => {
    const app = await renderApp(<SupportScreen />, { messages });

    await expectEverythingFromTheCatalog(app, text(/Chave Pix/));
  });

  it('the copies kept on the device, with one that expired', async () => {
    const offlineStore = createInMemoryOfflineStore();
    for (const [id, validUntil] of [
      ['e1', '2099-01-01T12:00:00.000Z'],
      ['e2', '2020-01-01T12:00:00.000Z'],
    ] as const) {
      const kept = copyOf(id, 1);
      await offlineStore.stage({ ...kept, manifest: { ...kept.manifest, validUntil } });
      await offlineStore.commit(id, 1);
    }
    await renderApp(<OfflineLibrary onRetry={() => undefined} />, { messages, offlineStore });
    await screen.findByText(/Missa e2/);

    expect(
      textsOutsideTheCatalog(screenTexts(screen.toJSON()), ['Missa e1', 'Missa e2', 'janeiro']),
    ).toEqual([]);
  });

  it('the tabs', async () => {
    await renderApp(<TabsLayout />, { messages });
    await screen.findAllByText(/Perfil/);

    expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), [])).toEqual([]);
  });
});
