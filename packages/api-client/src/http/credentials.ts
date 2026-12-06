import type { SessionApi } from '../ports';

/**
 * A API recusa campos desconhecidos. Um objeto de formulário pode trazer mais do que o
 * tipo declara, então cada pedido leva só o que lhe pertence.
 */
export const signInBody = ({ email, password }: Parameters<SessionApi['signIn']>[0]) => ({
  email,
  password,
});

export const signUpBody = ({
  displayName,
  email,
  password,
}: Parameters<SessionApi['signUp']>[0]) => ({
  displayName,
  email,
  password,
});
