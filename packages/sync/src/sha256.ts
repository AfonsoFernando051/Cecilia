/**
 * SHA-256 síncrono e sem dependências, para conferir no aparelho o que o servidor entrega
 * (ADR-016). A conferência é de integridade e a plataforma só oferece versões assíncronas.
 */

/** Palavras de 32 bits em ordem de rede; `DataView` lê sempre um número, sem índice vazio. */
function wordsOf(values: readonly number[]): DataView {
  const view = new DataView(new ArrayBuffer(values.length * 4));
  values.forEach((value, index) => view.setUint32(index * 4, value));
  return view;
}

const word = (view: DataView, index: number): number => view.getUint32(index * 4);
const setWord = (view: DataView, index: number, value: number): void =>
  view.setUint32(index * 4, value >>> 0);

const ROUND_CONSTANTS = wordsOf([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const INITIAL_STATE = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

const BLOCK_BYTES = 64;
const REPLACEMENT_CHARACTER = 0xfffd;

const rotateRight = (value: number, bits: number) => (value >>> bits) | (value << (32 - bits));

/** UTF-8 do texto; um substituto isolado vira U+FFFD, como no `TextEncoder` do servidor. */
function utf8(text: string): number[] {
  const bytes: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    let point = text.charCodeAt(index);
    if (point >= 0xd800 && point <= 0xdbff) {
      const low = text.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        point = 0x10000 + ((point - 0xd800) << 10) + (low - 0xdc00);
        index += 1;
      } else {
        point = REPLACEMENT_CHARACTER;
      }
    } else if (point >= 0xdc00 && point <= 0xdfff) {
      point = REPLACEMENT_CHARACTER;
    }
    if (point < 0x80) bytes.push(point);
    else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
    else if (point < 0x10000) {
      bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    } else {
      bytes.push(
        0xf0 | (point >> 18),
        0x80 | ((point >> 12) & 0x3f),
        0x80 | ((point >> 6) & 0x3f),
        0x80 | (point & 0x3f),
      );
    }
  }
  return bytes;
}

/** A mensagem com o bit 1, zeros e o comprimento em bits, em blocos de 64 bytes. */
function padded(message: readonly number[]): Uint8Array {
  const total = Math.ceil((message.length + 9) / BLOCK_BYTES) * BLOCK_BYTES;
  const bytes = new Uint8Array(total);
  bytes.set(message);
  bytes[message.length] = 0x80;
  const view = new DataView(bytes.buffer);
  view.setUint32(total - 8, Math.floor((message.length * 8) / 0x100000000));
  view.setUint32(total - 4, (message.length * 8) >>> 0);
  return bytes;
}

function compress(state: DataView, block: DataView): void {
  const schedule = new DataView(new ArrayBuffer(64 * 4));
  for (let index = 0; index < 16; index += 1) setWord(schedule, index, word(block, index));
  for (let index = 16; index < 64; index += 1) {
    const previous15 = word(schedule, index - 15);
    const previous2 = word(schedule, index - 2);
    const small0 = rotateRight(previous15, 7) ^ rotateRight(previous15, 18) ^ (previous15 >>> 3);
    const small1 = rotateRight(previous2, 17) ^ rotateRight(previous2, 19) ^ (previous2 >>> 10);
    setWord(
      schedule,
      index,
      word(schedule, index - 16) + small0 + word(schedule, index - 7) + small1,
    );
  }

  let a = word(state, 0);
  let b = word(state, 1);
  let c = word(state, 2);
  let d = word(state, 3);
  let e = word(state, 4);
  let f = word(state, 5);
  let g = word(state, 6);
  let h = word(state, 7);
  for (let index = 0; index < 64; index += 1) {
    const big1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
    const choice = (e & f) ^ (~e & g);
    const first = (h + big1 + choice + word(ROUND_CONSTANTS, index) + word(schedule, index)) >>> 0;
    const big0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
    const majority = (a & b) ^ (a & c) ^ (b & c);
    const second = (big0 + majority) >>> 0;
    h = g;
    g = f;
    f = e;
    e = (d + first) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (first + second) >>> 0;
  }
  [a, b, c, d, e, f, g, h].forEach((value, index) =>
    setWord(state, index, word(state, index) + value),
  );
}

/** SHA-256 do texto em UTF-8, em hexadecimal minúsculo (64 caracteres). */
export function sha256Hex(text: string): string {
  const bytes = padded(utf8(text));
  const view = new DataView(bytes.buffer);
  const state = wordsOf(INITIAL_STATE);
  for (let offset = 0; offset < bytes.length; offset += BLOCK_BYTES) {
    compress(state, new DataView(view.buffer, offset, BLOCK_BYTES));
  }
  return Array.from({ length: 8 }, (_, index) =>
    word(state, index).toString(16).padStart(8, '0'),
  ).join('');
}
