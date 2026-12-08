import { demoUsers } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { RecoverScreen } from '../features/auth/recover-screen';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { SignUpScreen } from '../features/auth/sign-up-screen';
import { OnboardingScreen } from '../features/onboarding/onboarding-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { renderApp } from './render-app';
import { screenTexts } from './screen-texts';

const messages = pseudoMessages(ptBR);

/** O que as telas mostram e não se traduz: nomes, e-mails e o que a coordenação cadastrou. */
const DATA = [
  ...demoUsers.flatMap((user) => [user.displayName, user.email]),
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

  it('sign up, with a password that is too short', async () => {
    await renderApp(<SignUpScreen />, { messages, userId: null });
    await press(/Criar conta/);

    await expectEverythingFromTheCatalog(alerted);
  });

  it('password recovery, once the instructions were asked for', async () => {
    await renderApp(<RecoverScreen />, { messages, userId: null });
    await fireEvent.changeText(screen.getByLabelText(/E-mail/), 'ana@exemplo.invalid');
    await press(/Enviar instruções/);

    await expectEverythingFromTheCatalog(() => screen.getByText(/Se houver uma conta/));
  });

  it.each([false, true])('first steps (another ministry: %s)', async (additional) => {
    await renderApp(<OnboardingScreen additional={additional} />, { messages, userId: signedIn });
    await press(/Criar ministério/);

    await expectEverythingFromTheCatalog(alerted);
  });

  it('profile, with the account deletion open', async () => {
    await renderApp(<ProfileScreen />, { messages, userId: signedIn });
    await fireEvent.press(await screen.findByRole('button', { name: /Excluir minha conta/ }));

    await expectEverythingFromTheCatalog(() => screen.getByText(/Confirmar exclusão/));
  });
});
