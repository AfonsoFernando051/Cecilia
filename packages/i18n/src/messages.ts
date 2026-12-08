import { ptBR } from './locales/pt-BR';

export { ptBR };

export type Messages = typeof ptBR;
export type Locale = 'pt-BR';

export const locales: Readonly<Record<Locale, Messages>> = { 'pt-BR': ptBR };
