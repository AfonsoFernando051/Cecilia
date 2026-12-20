import { createECDH, generateKeyPairSync } from 'node:crypto';

/**
 * O par de chaves VAPID do servidor (RFC 8292), em base64url sem preenchimento: a pública é o
 * ponto P-256 não comprimido (65 octetos), que o navegador recebe ao se inscrever; a privada, o
 * escalar (32 octetos), segredo que assina o JWT de cada envio.
 */
export interface VapidKeyPair {
  readonly publicKey: string;
  readonly privateKey: string;
}

const PRIVATE_KEY_BYTES = 32;
const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/** Os octetos de um texto base64url com o tamanho esperado; `null` fora disso. */
export function base64urlBytes(value: string, length: number): Buffer | null {
  if (!BASE64URL.test(value)) return null;
  const bytes = Buffer.from(value, 'base64url');
  return bytes.length === length ? bytes : null;
}

export function generateVapidKeys(): VapidKeyPair {
  const jwk = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({
    format: 'jwk',
  });
  const raw = (value: string | undefined) => Buffer.from(value ?? '', 'base64url');
  const point = Buffer.concat([Buffer.from([4]), raw(jwk.x), raw(jwk.y)]);
  return { publicKey: point.toString('base64url'), privateKey: raw(jwk.d).toString('base64url') };
}

/** A chave pública da privada, para conferir o par na subida; `null` se não é chave P-256. */
export function vapidPublicKeyOf(privateKey: string): string | null {
  const scalar = base64urlBytes(privateKey, PRIVATE_KEY_BYTES);
  if (!scalar) return null;
  try {
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(scalar);
    return ecdh.getPublicKey().toString('base64url');
  } catch {
    return null;
  }
}

/** O contato do servidor no VAPID: um e-mail (`mailto:`) ou uma página `https:` (RFC 8292). */
export function isVapidSubject(value: string): boolean {
  if (value.startsWith('mailto:')) return /^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
  return URL.canParse(value) && new URL(value).protocol === 'https:';
}
