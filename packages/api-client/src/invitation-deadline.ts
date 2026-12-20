/**
 * O que a API responde no lugar do prazo de um link que não vence (BR13, ADR-047). Os apps já
 * instalados exigem uma data em `expiresAt` e recusariam o ministério inteiro sem ela; para eles,
 * esta nunca chega.
 */
export const NO_DEADLINE = '9999-12-31T23:59:59.000Z';
