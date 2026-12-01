/** Chave estável de um item do repertório, preservada entre revisões. */
export const createItemKey = (): string => `item-${crypto.randomUUID()}`;
