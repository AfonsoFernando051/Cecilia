import type { Segment } from './types';

/** Uma palavra com seus espaços finais, ou um trecho só de espaços. */
const CHUNK_PATTERN = /\s*\S+\s*|\s+/g;
const ENDS_WITH_SPACE = /\s$/;

/**
 * Agrupa os segmentos de uma linha em palavras indivisíveis, para que a tela quebre
 * linhas só entre palavras sem separar o acorde da sílaba. A letra é preservada.
 */
export function toWords(segments: readonly Segment[]): Segment[][] {
  const words: Segment[][] = [];
  let current: Segment[] = [];

  for (const segment of segments) {
    const chunks: readonly string[] = segment.lyric.match(CHUNK_PATTERN) ?? [''];
    chunks.forEach((lyric, index) => {
      current.push({ chord: index === 0 ? segment.chord : null, lyric });
      if (ENDS_WITH_SPACE.test(lyric)) {
        words.push(current);
        current = [];
      }
    });
  }
  if (current.length > 0) words.push(current);
  return words;
}
