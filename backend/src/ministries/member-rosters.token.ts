/**
 * Liga a porta `MemberRosters` ao módulo da escala, que importa este: a composição fornece o
 * adaptador sem ciclo entre os módulos (ADR-054).
 */
export const MEMBER_ROSTERS = Symbol('MemberRosters');
