import { describe, expect, it } from 'vitest';
import { partnerPix, supportPix } from './support-pix';

/** Os campos do BR Code: dois dígitos de identificação, dois de tamanho e o valor. */
function fieldsOf(code: string): ReadonlyMap<string, string> {
  const fields = new Map<string, string>();
  for (let at = 0; at < code.length;) {
    const size = Number(code.slice(at + 2, at + 4));
    fields.set(code.slice(at, at + 2), code.slice(at + 4, at + 4 + size));
    at += 4 + size;
  }
  return fields;
}

/** Sem acento nem caixa: o código do Pix leva só letras simples. */
const plain = (name: string) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** CRC-16/CCITT-FALSE, o que o Banco Central pede no fim do código. */
function checksumOf(text: string): string {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

describe.each([
  ['Cecília', supportPix],
  ['partner', partnerPix],
])('the Pix of the %s (BR79, BR81)', (_, pix) => {
  const fields = fieldsOf(pix.code);

  it('pays the key shown on the screen', () => {
    const account = fieldsOf(fields.get('26') ?? '');

    expect(account.get('00')).toBe('BR.GOV.BCB.PIX');
    expect(account.get('01')).toBe(pix.key);
    expect(plain(pix.receiver)).toContain(plain(fields.get('59') ?? '-'));
  });

  it('leaves the amount to the person and can be paid many times', () => {
    expect(fields.has('54')).toBe(false);
    // "12" é o código de uso único; ausente ou "11", o código se reaproveita.
    expect(fields.get('01') ?? '11').toBe('11');
  });

  it('carries the checksum banks verify', () => {
    expect(fields.get('63')).toBe(checksumOf(pix.code.slice(0, -4)));
  });
});

it('names who receives the donation to the partner as the bank shows it (BR81)', () => {
  expect(partnerPix.receiver).toBe('Fraternidade de Belo Horizonte');
  // O campo 59 do BR Code aceita até 25 caracteres.
  expect(fieldsOf(partnerPix.code).get('59')).toBe('FRATERNIDADE DE BELO HORI');
});
