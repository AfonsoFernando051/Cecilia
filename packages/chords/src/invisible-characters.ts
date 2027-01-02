/** Espaço de largura zero, junção de palavras, marca de ordem de bytes e hífen opcional. */
const INVISIBLE = /[\u200B\u2060\uFEFF\u00AD]/g;

/**
 * O texto sem os caracteres que não aparecem na tela e vêm junto do que se copia da web.
 * Colados a um acorde ("G#m" e um espaço de largura zero), eles o fariam passar por letra.
 */
export const withoutInvisible = (text: string): string => text.replace(INVISIBLE, '');
