/**
 * Chave de comparação de um local: sem caixa, acentos ou espaços repetidos. O banco aplica
 * a mesma regra na função `location_key`; um teste de integração confere as duas.
 */
export const locationKey = (name: string): string =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
