import { localDateOf, localTimeOf } from '../events/local-time';
import { addDays } from '../liturgy/calendar-date';

/** Por onde quem administra a plataforma sabe das contas novas (BR85). */
export interface SignupNoticePreferences {
  /** Uma notificação logo depois do cadastro. */
  readonly push: boolean;
  /** Um resumo por dia, só se alguém entrou. */
  readonly email: boolean;
}

export const DEFAULT_SIGNUP_NOTICE_PREFERENCES: SignupNoticePreferences = {
  push: true,
  email: true,
};

/** O dia do resumo é o de São Paulo, como as semanas do relatório de uso (BR57). */
export const SIGNUP_DIGEST_TIMEZONE = 'America/Sao_Paulo';
/** O resumo do dia anterior sai a partir desta hora. */
export const SIGNUP_DIGEST_HOUR = 8;

const LONGEST_FIRST_NAME = 20;
/** Letras, acentos, hífen e apóstrofo: sem ponto nem barra, o nome nunca vira um link. */
const NOT_IN_A_NAME = /[^\p{L}\p{M}'’-]/gu;

/**
 * "Maria S.": o primeiro nome e a inicial do último. O aviso aparece na tela bloqueada e fica na
 * caixa de e-mail, e quem se cadastra escreve o nome que quiser. Vazio se não sobrar letra.
 */
export function abbreviatedName(displayName: string): string {
  const [first = '', ...others] = displayName
    .split(/\s+/)
    .map((part) => part.replace(NOT_IN_A_NAME, ''))
    .filter((part) => part !== '');
  const letters = [...first];
  const short =
    letters.length > LONGEST_FIRST_NAME
      ? `${letters.slice(0, LONGEST_FIRST_NAME).join('')}…`
      : first;
  const initial = [...(others.at(-1) ?? '')][0];
  return initial ? `${short} ${initial.toLocaleUpperCase('pt-BR')}.` : short;
}

/** O dia que o resumo de agora cobre (AAAA-MM-DD), ou `null` antes da hora dele. */
export function signupDigestDay(now: Date): string | null {
  const instant = now.toISOString();
  const hour = Number(localTimeOf(instant, SIGNUP_DIGEST_TIMEZONE).slice(0, 2));
  if (hour < SIGNUP_DIGEST_HOUR) return null;
  return addDays(localDateOf(instant, SIGNUP_DIGEST_TIMEZONE), -1);
}
