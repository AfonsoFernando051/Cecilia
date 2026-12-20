/** Prazos das sessões e da recuperação de senha (ADR-009). */
import { PASSWORD_RESET_VALID_MINUTES } from '@missa/domain';

/** Validade do token de acesso. */
export const ACCESS_TOKEN_SECONDS = 15 * 60;

/** Prazo sem uso da sessão: cada renovação o reinicia. */
export const SESSION_IDLE_DAYS = 30;

/** Validade do link de redefinição de senha; os clientes a dizem na tela de recuperação. */
export const RESET_VALID_MINUTES = PASSWORD_RESET_VALID_MINUTES;
