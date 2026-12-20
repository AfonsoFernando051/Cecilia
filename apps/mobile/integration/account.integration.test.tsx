import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTokenSessionApi } from '@missa/api-client/http';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { ptBR as t } from '@missa/i18n';
import { screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import {
  newPerson,
  openApp,
  openTab,
  press,
  signIn,
  signOut,
  signUp,
  signUpWithMinistry,
  type,
  createMinistry,
} from './device';

declare const nodeFetch: typeof fetch;

/** Token do link entregue ao adaptador de e-mail local para este endereço. */
function resetTokenFor(address: string): string | undefined {
  const outbox = process.env.E2E_MAIL_OUTBOX ?? '';
  return readdirSync(outbox)
    .map((name) => JSON.parse(readFileSync(join(outbox, name), 'utf8')))
    .find((message) => message.to === address)
    ?.text.match(/#token=(\S+)/)?.[1];
}

/** O link do e-mail abre a web; aqui o mesmo pedido que a página dela faz. */
const resetThroughTheLink = (token: string, password: string) =>
  createTokenSessionApi({
    baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
    fetch: (input, init) => nodeFetch(input, init),
    secrets: { read: async () => null, write: async () => {}, clear: async () => {} },
  }).resetPassword(token, password);

it('creates an account and a ministry, and is still signed in after reopening the app', async () => {
  const ana = newPerson('Ana do celular');
  const first = await openApp();

  await signUp(ana);
  // O cadastro cai direto no app, no espaço pessoal, sem escolha a fazer (BR20).
  expect(await screen.findByText(/Meu espaço/)).toBeTruthy();
  await createMinistry('Coral do celular');

  expect(await screen.findByText(/Coral do celular/)).toBeTruthy();
  await first.unmount();

  await openApp();

  expect(await screen.findByText(/Coral do celular/)).toBeTruthy();
});

it('recovers the password through the e-mail sent for the app', async () => {
  const person = newPerson('Esquecida do celular');
  await openApp();
  await signUpWithMinistry(person, 'Coral da senha');
  await signOut();

  await press(t.auth.forgotPassword);
  await type(t.common.email, person.email);
  await press(t.auth.sendInstructions);
  expect(await screen.findByText(new RegExp(`^${t.auth.instructionsSent}`))).toBeTruthy();
  await waitFor(() => expect(resetTokenFor(person.email)).toBeTruthy());
  await resetThroughTheLink(resetTokenFor(person.email) ?? '', 'outra-senha-bem-longa');
  await press(t.common.back);

  await signIn(person);
  expect(await screen.findByText(t.auth.invalidCredentials)).toBeTruthy();
  await signIn({ email: person.email, password: 'outra-senha-bem-longa' });
  expect(await screen.findByRole('button', { name: t.events.create })).toBeTruthy();
});

it('asking to delete the account signs out, and signing in again undoes the request', async () => {
  const person = newPerson('Saindo do celular');
  // O aviso é um alerta do sistema, que continua na tela depois que a rota muda.
  const alert = jest.spyOn(Alert, 'alert');
  await openApp();
  await signUpWithMinistry(person, 'Coral de quem sai');

  await openTab(t.navigation.profile);
  await press(t.account.deleteMine);
  await type(t.account.yourPassword, 'senha-que-nao-e-a-dela');
  await press(t.account.confirmDeletion);
  expect(await screen.findByText(t.account.wrongPassword)).toBeTruthy();
  await type(t.account.yourPassword, person.password);
  await press(t.account.confirmDeletion);
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith(
      t.account.deletionRequested,
      t.account.cancelWithin(ACCOUNT_DELETION_GRACE_DAYS),
    ),
  );

  // Entrar de novo antes do prazo cancela o pedido e devolve o ministério (ADR-022).
  await signIn(person);
  expect(await screen.findByText(/Coral de quem sai/)).toBeTruthy();
});
