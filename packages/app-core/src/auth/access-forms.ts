import type { Messages } from '@missa/i18n';
import { isValidEmail } from '@missa/domain';
import { describePasswordProblem } from './messages';

/**
 * Campos das telas de acesso conferidos antes de chamar a API. Cada problema vai para o
 * campo em que se corrige; um objeto vazio quer dizer que o formulário pode seguir.
 */
export interface SignInProblems {
  readonly email?: string;
  readonly password?: string;
}

export interface SignUpProblems extends SignInProblems {
  readonly name?: string;
  readonly confirmation?: string;
}

const isBlank = (value: string) => value.trim() === '';

/**
 * Só o que falta. O que foi digitado segue para o servidor, que recusa com a mensagem
 * genérica sem dizer se a conta existe.
 */
export function findSignInProblems(
  { email, password }: { readonly email: string; readonly password: string },
  t: Messages,
): SignInProblems {
  return {
    ...(isBlank(email) && { email: t.auth.emailRequired }),
    ...(password === '' && { password: t.auth.passwordRequired }),
  };
}

/** A senha vazia é campo obrigatório, e não senha curta: a regra de tamanho já está na dica. */
export function findSignUpProblems(
  form: {
    readonly name: string;
    readonly email: string;
    readonly password: string;
    readonly confirmation: string;
  },
  t: Messages,
): SignUpProblems {
  const password =
    form.password === '' ? t.auth.passwordRequired : describePasswordProblem(form.password, t);
  const confirmation =
    form.confirmation === ''
      ? t.auth.confirmationRequired
      : !password && form.confirmation !== form.password
        ? t.auth.passwordsDiffer
        : null;
  return {
    ...(isBlank(form.name) && { name: t.auth.nameRequired }),
    ...(isBlank(form.email) && { email: t.auth.emailRequired }),
    ...(password && { password }),
    ...(confirmation && { confirmation }),
  };
}

/** A resposta do pedido continua a mesma para qualquer endereço; aqui só a forma. */
export function findRecoveryProblem(email: string, t: Messages): string | null {
  if (isBlank(email)) return t.auth.emailRequired;
  return isValidEmail(email.trim()) ? null : t.auth.emailInvalid;
}
