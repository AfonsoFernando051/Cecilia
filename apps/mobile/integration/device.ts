/** O aparelho dos testes: abrir o app, preencher, tocar e ligar ou desligar a rede. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createRealApiClient, createTokenSessionApi } from '@missa/api-client/http';
import { ptBR as t } from '@missa/i18n';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ExpoRoot } from 'expo-router';
import { getMockContext } from 'expo-router/build/testing-library/mock-config';
import { createElement } from 'react';
// Registra os simulados nativos de que o roteador precisa.
import 'expo-router/testing-library';
import { network } from '../src/test/network-mock';

declare const nodeFetch: typeof fetch;

let online = true;

export function setOnline(value: boolean) {
  online = value;
  network.state = { isConnected: value, isInternetReachable: value };
}

let firstLaunch = true;

beforeEach(async () => {
  await AsyncStorage.clear();
  firstLaunch = true;
  setOnline(true);
  globalThis.fetch = (input, init) =>
    online ? nodeFetch(input, init) : Promise.reject(new TypeError('Network request failed'));
});

/** Abre o app como no aparelho, a partir das rotas; a sessão guardada continua valendo. */
export async function openApp() {
  // Não é o renderRouter do Expo: ele liga o relógio falso, e a API responde no tempo real.
  process.env.EXPO_ROUTER_IMPORT_MODE = 'sync';
  const app = await render(
    createElement(ExpoRoot, { context: getMockContext('src/app'), location: '/' }),
  );
  if (firstLaunch) {
    await press(t.onboarding.welcome.haveAccount);
    firstLaunch = false;
  }
  return app;
}

export const press = async (name: string | RegExp) =>
  fireEvent.press(await screen.findByRole('button', { name }));

/** As ações menos usadas do evento ficam em "Mais ações do evento". */
export async function chooseEventAction(name: string) {
  await press(t.events.moreActions);
  await press(name);
}

export const type = async (label: string | RegExp, value: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), value);

let people = 0;

export function newPerson(name: string) {
  people += 1;
  return {
    name,
    email: `mobile-${Date.now()}-${people}@example.test`,
    password: 'uma-senha-bem-longa',
  };
}

export type Person = ReturnType<typeof newPerson>;

export async function signUp(person: Person) {
  await press(t.auth.createAccount);
  await screen.findByLabelText(t.auth.name);
  await type(t.auth.name, person.name);
  await type(t.common.email, person.email);
  await type(t.common.password, person.password);
  await type(t.auth.repeatPassword, person.password);
  await press(t.auth.createAccount);
}

export async function signIn({ email, password }: { email: string; password: string }) {
  await type(t.common.email, email);
  await type(t.common.password, password);
  await press(t.auth.enterTitle);
}

/** No Android os itens da barra são abas, não botões. */
export const openTab = async (title: string) =>
  fireEvent.press(await screen.findByRole('tab', { name: new RegExp(`^${title}(,|$)`) }));

export async function signOut() {
  await openTab(t.navigation.profile);
  await press(t.account.signOut);
  await screen.findByLabelText(t.common.password);
}

/** Outro aparelho da mesma pessoa: o cliente real da API, sem as telas. */
export async function otherDevice({ email, password }: { email: string; password: string }) {
  let secret: string | null = null;
  const session = createTokenSessionApi({
    baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
    fetch: (input, init) => nodeFetch(input, init),
    secrets: {
      read: async () => secret,
      write: async (value) => {
        secret = value;
      },
      clear: async () => {
        secret = null;
      },
    },
  });
  await session.signIn({ email, password });
  return createRealApiClient(session);
}

/** De uma conta só com o espaço pessoal à tela de criar ou entrar em um ministério. */
async function openJoinMinistry() {
  await openTab(t.navigation.ministry);
  await press(t.ministries.createOrJoinMinistry);
}

export async function createMinistry(name: string) {
  await openJoinMinistry();
  await type(t.joining.ministryName, name);
  await press(t.joining.createMinistry);
  await openTab(t.navigation.home);
}

export async function joinMinistry(code: string) {
  await openJoinMinistry();
  await type(t.joining.invitationCode, code);
  await press(t.joining.seeInvitation);
  // Entra só depois de ver o ministério e confirmar (BR49).
  await press(t.joining.joinMinistry);
  await openTab(t.navigation.home);
}

export async function signUpWithMinistry(person: Person, ministry: string) {
  await signUp(person);
  await createMinistry(ministry);
  // O ministério novo não tem eventos: o Início oferece criar o primeiro.
  await screen.findByRole('button', { name: t.events.create });
}

export const turnOn = async (label: string) =>
  fireEvent(await screen.findByLabelText(label), 'valueChange', true);

/** Entrar e reabrir o app começam no "Meu espaço": a pessoa escolhe o ministério no seletor. */
export async function chooseMinistry(name: string) {
  const inUse = (space: string) => `${t.navigation.currentMinistry}: ${space}`;
  await fireEvent.press(await screen.findByLabelText(inUse(t.ministries.personalSpace)));
  await fireEvent.press(await screen.findByText(name));
  await screen.findByLabelText(inUse(name));
}

/** Fecha o app e abre de novo, que volta ao início; a conta continua conectada. */
export async function reopen(app: Awaited<ReturnType<typeof openApp>>) {
  await app.unmount();
  return openApp();
}

/** Escolhe no seletor, que cobre a tela até a música entrar no rascunho. */
export async function pickSong(title: string) {
  const choice = t.songPicker.chooseSong(title);
  await press(choice);
  await waitFor(() => expect(screen.queryByRole('button', { name: choice })).toBeNull());
}

/** Abre um campo de escolha e marca a opção. */
export async function choose(field: string, option: string) {
  await press(new RegExp(`^${field}:`));
  await fireEvent.press(await screen.findByRole('radio', { name: option }));
}
