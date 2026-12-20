/** Regras de cadastro, usadas pelo servidor e pelos formulários dos apps (ADR-009). */
export const PASSWORD_MIN_LENGTH = 8;
/** Por quanto tempo vale o link de redefinição de senha. */
export const PASSWORD_RESET_VALID_MINUTES = 30;
/** Limita o custo do hash de uma entrada enorme. */
export const PASSWORD_MAX_LENGTH = 128;
export const EMAIL_MAX_LENGTH = 254;
export const DISPLAY_NAME_MAX_LENGTH = 120;

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+$/;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/** Só a forma: quem prova que o endereço existe é o envio do e-mail. */
export const isValidEmail = (email: string): boolean =>
  email.length <= EMAIL_MAX_LENGTH && EMAIL_SHAPE.test(email);

export type PasswordProblem = 'too-short' | 'too-long';

export function passwordProblem(password: string): PasswordProblem | null {
  const { length } = [...password];
  if (length < PASSWORD_MIN_LENGTH) return 'too-short';
  return length > PASSWORD_MAX_LENGTH ? 'too-long' : null;
}
