import {
  DISPLAY_NAME_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  isValidEmail,
  normalizeEmail,
  PASSWORD_MAX_LENGTH,
  passwordProblem,
} from '@missa/domain';
import { z } from 'zod';

/** Folga para espaços nas pontas, que a normalização remove. */
const email = z
  .string()
  .max(EMAIL_MAX_LENGTH * 2)
  .transform(normalizeEmail);

const newPassword = z.string().refine((value) => passwordProblem(value) === null);

export const signUpSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(DISPLAY_NAME_MAX_LENGTH),
  email: email.refine(isValidEmail),
  password: newPassword,
});

/** No login não há regra de formato: o que não confere é só "credenciais inválidas". */
export const loginSchema = z.strictObject({
  email,
  password: z.string().max(PASSWORD_MAX_LENGTH * 2),
});

/** Um token do Google tem cerca de 1,5 mil caracteres. */
export const googleSchema = z.strictObject({ idToken: z.string().min(1).max(8192) });

/** Vincular exige a senha da conta e a credencial do Google (ADR-029). */
export const linkGoogleSchema = z.strictObject({
  idToken: z.string().min(1).max(8192),
  password: z
    .string()
    .min(1)
    .max(PASSWORD_MAX_LENGTH * 2),
});

/** A primeira senha da conta criada pelo Google, confirmada por ele (ADR-038). */
export const createPasswordSchema = z.strictObject({
  idToken: z.string().min(1).max(8192),
  password: newPassword,
});

export const refreshSchema = z.strictObject({ refreshToken: z.string().min(1).max(200) });

export const resetRequestSchema = z.strictObject({ email: email.refine(isValidEmail) });

export const confirmResetSchema = z.strictObject({
  token: z.string().min(1).max(200),
  password: newPassword,
});

/** Conta com senha a confirma; conta só do Google não envia nada. */
export const deletionSchema = z.strictObject({
  password: z
    .string()
    .max(PASSWORD_MAX_LENGTH * 2)
    .optional(),
});

export type DeletionBody = z.infer<typeof deletionSchema>;
export type ResetRequestBody = z.infer<typeof resetRequestSchema>;
export type ConfirmResetBody = z.infer<typeof confirmResetSchema>;
export type RefreshBody = z.infer<typeof refreshSchema>;
export type GoogleBody = z.infer<typeof googleSchema>;
export type LinkGoogleBody = z.infer<typeof linkGoogleSchema>;
export type CreatePasswordBody = z.infer<typeof createPasswordSchema>;
export type SignUpBody = z.infer<typeof signUpSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
