/** O que o Windows-1252 põe entre 0x80 e 0x9F; o resto dele é igual ao código do caractere. */
const WINDOWS_PUNCTUATION = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

const BYTE_ORDER_MARK = '\uFEFF';
/** Pedaços pequenos: um arquivo inteiro como argumentos estouraria a pilha. */
const CHUNK = 4096;

function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    let escaped = '';
    for (const byte of bytes) escaped += `%${byte.toString(16).padStart(2, '0')}`;
    return decodeURIComponent(escaped);
  } catch {
    return null;
  }
}

function decodeWindows(bytes: Uint8Array): string {
  let text = '';
  for (let start = 0; start < bytes.length; start += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(start, start + CHUNK));
  }
  return text.replace(
    /[\u0080-\u009f]/g,
    (char) => WINDOWS_PUNCTUATION[char.charCodeAt(0) - 0x80] ?? char,
  );
}

/**
 * O texto de um arquivo, em UTF-8 ou, nos antigos, em Windows-1252. `null` quando não é texto,
 * como uma imagem ou um documento com a extensão trocada.
 */
export function decodeText(bytes: Uint8Array): string | null {
  if (bytes.includes(0)) return null;
  const text = decodeUtf8(bytes) ?? decodeWindows(bytes);
  return text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text;
}
