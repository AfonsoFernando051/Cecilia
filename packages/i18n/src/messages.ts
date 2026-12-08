import { ptBR } from './locales/pt-BR';

export { ptBR };

export type Messages = typeof ptBR;
export type Locale = 'pt-BR';

export const locales: Readonly<Record<Locale, Messages>> = { 'pt-BR': ptBR };

/** O idioma da interface. Trocar o idioma dos apps é trocar esta linha (ADR-027). */
export const interfaceMessages: Messages = locales['pt-BR'];
