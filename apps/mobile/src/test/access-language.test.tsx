import { officialProfiles, presentationUrl } from '@missa/app-core';
import { demoUsers } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { RecoverScreen } from '../features/auth/recover-screen';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { SignUpScreen } from '../features/auth/sign-up-screen';
import { JoinMinistryScreen } from '../features/ministry/join-ministry-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { dateWords } from './event-data';
import { renderApp } from './render-app';
import { screenTexts } from './screen-texts';

const messages = pseudoMessages(ptBR);

/**
 * O que as telas mostram e não se traduz: nomes, e-mails e o que a coordenação cadastrou. No
 * Perfil, a capitular é a inicial do nome, e a folhinha de cada paleta tem uma data.
 */
const DATA = [
  presentationUrl,
  // Os nomes das redes, iguais em qualquer idioma.
  ...officialProfiles.map(({ name }) => name),
  ...demoUsers.flatMap((user) => [user.displayName, user.email, user.displayName.charAt(0)]),
  ...dateWords(),
  'Ministério de Música Exemplo',
  'Coral Jovem Exemplo',
  'Coordenação',
  'Músicos',
  'invitation-pending',
];

const signedIn = demoUsers[0]?.id ?? '';

async function expectEverythingFromTheCatalog(ready: () => unknown) {
  await waitFor(ready);
  expect(textsOutsideTheCatalog(screenTexts(screen.toJSON()), DATA)).toEqual([]);
}

const press = (name: RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const alerted = () => expect(screen.queryAllByText(/Informe|Use pelo menos/).length).toBe(1);

describe('access and account screens in another language', () => {
  it('sign in', async () => {
    await renderApp(<SignInScreen />, { messages, userId: null });

    await expectEverythingFromTheCatalog(() => screen.getByText(/Contas de demonstração/));
  });

  it('sign up, with every field missing', async () => {
    await renderApp(<SignUpScreen />, { messages, userId: null });
    await press(/Criar conta/);

    // Nome, e-mail, senha e a confirmação dela.
    await expectEverythingFromTheCatalog(() =>
      expect(screen.queryAllByText(/Informe|Repita a senha/)).toHaveLength(4),
    );
  });

  it('sign up, with a password that is too short', async () => {
    await renderApp(<SignUpScreen />, { messages, userId: null });
    await fireEvent.changeText(screen.getByLabelText('⟦Senha⟧'), '123');
    await press(/Criar conta/);

    await expectEverythingFromTheCatalog(() => screen.getByText(/Use pelo menos/));
  });

  it('password recovery, once the instructions were asked for', async () => {
    await renderApp(<RecoverScreen />, { messages, userId: null });
    await fireEvent.changeText(screen.getByLabelText(/E-mail/), 'ana@exemplo.invalid');
    await press(/Enviar instruções/);

    await expectEverythingFromTheCatalog(() => screen.getByText(/Enviamos o link/));
  });

  it('creating or joining a ministry', async () => {
    await renderApp(<JoinMinistryScreen />, { messages, userId: signedIn });
    await press(/Criar ministério/);

    await expectEverythingFromTheCatalog(alerted);
  });

  it('profile, with the account deletion open', async () => {
    await renderApp(<ProfileScreen />, { messages, userId: signedIn });
    expect(await screen.findByText(messages.recommend.title)).toBeTruthy();
    expect(screen.getByText('https://appcecilia.com.br/about')).toBeTruthy();
    await fireEvent.press(await screen.findByRole('button', { name: /Excluir minha conta/ }));

    await expectEverythingFromTheCatalog(() => screen.getByText(/Confirmar exclusão/));
  });
});
