export interface User {
  readonly id: string;
  readonly displayName: string;
  readonly email: string;
  readonly isModerator: boolean;
  /** Administrador da plataforma: concede e retira os papéis globais (BR24). */
  readonly isAdmin: boolean;
}

export const MINISTRY_KINDS = ['group', 'personal'] as const;

/** `personal` é o espaço de quem toca sozinho: um ministério de uma só pessoa (ADR-028). */
export type MinistryKind = (typeof MINISTRY_KINDS)[number];

export interface Ministry {
  readonly id: string;
  readonly name: string;
  readonly kind: MinistryKind;
}
