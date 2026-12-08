import { demoUsers } from '@missa/api-client/mock';
import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { DeleteAccountInfo } from '../features/account-deletion/delete-account-info';
import {
  RecoverScreen,
  ResetPasswordScreen,
  SignInScreen,
  SignUpScreen,
} from '../features/auth/auth-screens';
import { OnboardingScreen } from '../features/onboarding/onboarding-screen';
import { ProfileScreen } from '../features/profile/profile-screen';
import { PrototypeTools } from '../features/prototype-tools/prototype-tools';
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

const submitForm = () => fireEvent.submit(document.querySelector('form') as HTMLFormElement);

async function expectEverythingFromTheCatalog(ready: () => unknown) {
  await waitFor(ready);
  expect(textsOutsideTheCatalog(screenTexts(), DATA)).toEqual([]);
}

async function shown(ui: ReactElement, userId: string | null = null) {
  await renderApp(ui, { messages, userId });
}

const signedIn = demoUsers[0]?.id ?? '';
const heading = () => screen.getByRole('heading', { level: 1 });

describe('access and account screens in another language', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('sign in', async () => {
    await shown(<SignInScreen />);
    submitForm();

    await expectEverythingFromTheCatalog(() =>
      expect(document.querySelector('.field-error')).not.toBeNull(),
    );
  });

  it('sign up, with a password that is too short', async () => {
    await shown(<SignUpScreen />);
    submitForm();

    await expectEverythingFromTheCatalog(() =>
      expect(document.querySelector('.field-error')).not.toBeNull(),
    );
  });

  it('password recovery, once the instructions were asked for', async () => {
    await shown(<RecoverScreen />);
    fireEvent.change(document.querySelector('input') as HTMLInputElement, {
      target: { value: 'ana@exemplo.invalid' },
    });
    submitForm();

    await expectEverythingFromTheCatalog(() => screen.getByRole('status'));
  });

  it('new password, with a confirmation that differs', async () => {
    window.location.hash = '#token=abc';
    await shown(<ResetPasswordScreen />);
    await waitFor(() => expect(document.querySelector('form')).not.toBeNull());
    const [password] = document.querySelectorAll('input');
    fireEvent.change(password as HTMLInputElement, { target: { value: 'uma-senha-boa' } });
    submitForm();

    await expectEverythingFromTheCatalog(() =>
      expect(document.querySelector('.field-error')).not.toBeNull(),
    );
  });

  it('new password from an incomplete link', async () => {
    await shown(<ResetPasswordScreen />);

    await expectEverythingFromTheCatalog(() =>
      expect(document.querySelector('.notice-warning')).not.toBeNull(),
    );
  });

  it('first steps, with a ministry without a name', async () => {
    await shown(<OnboardingScreen />, signedIn);
    await waitFor(heading);
    submitForm();

    await expectEverythingFromTheCatalog(() =>
      expect(document.querySelector('.field-error')).not.toBeNull(),
    );
  });

  it('profile, with the account deletion open', async () => {
    const user = userEvent.setup();
    await shown(<ProfileScreen />, signedIn);
    await user.click(await screen.findByRole('button', { name: /Excluir minha conta/ }));

    await expectEverythingFromTheCatalog(() => screen.getByRole('dialog'));
  });

  it.each([true, false])('how to delete the account (requested: %s)', async (requested) => {
    await shown(<DeleteAccountInfo requested={requested} />);

    await expectEverythingFromTheCatalog(heading);
  });

  it('prototype tools', async () => {
    const user = userEvent.setup();
    await shown(<PrototypeTools />, signedIn);
    await user.click(screen.getByRole('button', { name: /Ferramentas do protótipo/ }));

    await expectEverythingFromTheCatalog(() => screen.getByRole('dialog'));
  });
});
