import { createCipheriv, createECDH, ECDH, hkdfSync, randomBytes } from 'node:crypto';

/**
 * A cifra do conteúdo do Web Push (RFC 8291), no formato `aes128gcm` (RFC 8188), com o
 * `node:crypto`, sem biblioteca (ADR-044). Só o navegador da inscrição lê o aviso: o serviço de
 * push do navegador vê o tamanho e os cabeçalhos, não o texto.
 */

const CURVE = 'prime256v1';
const RECORD_SIZE = 4096;
const SALT_BYTES = 16;
const TAG_BYTES = 16;
/** Ponto P-256 não comprimido: 0x04, x e y. */
const POINT_BYTES = 65;
const HEADER_BYTES = SALT_BYTES + 4 + 1 + POINT_BYTES;
/** O delimitador do último (e único) registro. */
const LAST_RECORD = Buffer.from([2]);
/** O que cabe num registro de 4096 octetos com o cabeçalho, o delimitador e a etiqueta. */
export const MAX_PLAINTEXT_BYTES = RECORD_SIZE - HEADER_BYTES - LAST_RECORD.length - TAG_BYTES;

const KEY_INFO = Buffer.from('WebPush: info\0', 'latin1');
const CEK_INFO = Buffer.from('Content-Encoding: aes128gcm\0', 'latin1');
const NONCE_INFO = Buffer.from('Content-Encoding: nonce\0', 'latin1');

/** As chaves da inscrição do navegador: `p256dh` (ponto P-256) e `auth` (16 octetos). */
export interface PushReceiver {
  readonly p256dh: Uint8Array;
  readonly auth: Uint8Array;
}

/** O sal e a chave efêmera do servidor, novos a cada mensagem; só o teste da RFC os fixa. */
export interface MessageSecrets {
  readonly salt: Uint8Array;
  readonly senderPrivateKey: Uint8Array;
}

function freshSecrets(): MessageSecrets {
  const sender = createECDH(CURVE);
  sender.generateKeys();
  return { salt: randomBytes(SALT_BYTES), senderPrivateKey: sender.getPrivateKey() };
}

const derive = (key: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number) =>
  Buffer.from(hkdfSync('sha256', key, salt, info, length));

/** O ponto é da curva P-256: a RFC 8291 exige conferir antes de usar a chave do navegador. */
export function isReceiverKey(key: Uint8Array): boolean {
  if (key.length !== POINT_BYTES || key[0] !== 4) return false;
  try {
    ECDH.convertKey(key, CURVE, undefined, undefined, 'uncompressed');
    return true;
  } catch {
    return false;
  }
}

/** A mensagem cifrada, num registro só: cabeçalho (sal, tamanho do registro e chave) e conteúdo. */
export function encryptPushMessage(
  plaintext: Uint8Array,
  receiver: PushReceiver,
  { salt, senderPrivateKey }: MessageSecrets = freshSecrets(),
): Buffer {
  if (plaintext.length > MAX_PLAINTEXT_BYTES) throw new RangeError('Push message too long');
  const sender = createECDH(CURVE);
  sender.setPrivateKey(senderPrivateKey);
  const senderPublic = sender.getPublicKey();
  const ecdhSecret = sender.computeSecret(receiver.p256dh);

  const keyInfo = Buffer.concat([KEY_INFO, receiver.p256dh, senderPublic]);
  const ikm = derive(ecdhSecret, receiver.auth, keyInfo, 32);
  const cek = derive(ikm, salt, CEK_INFO, 16);
  const nonce = derive(ikm, salt, NONCE_INFO, 12);

  const cipher = createCipheriv('aes-128-gcm', cek, nonce);
  const record = Buffer.concat([
    cipher.update(Buffer.concat([plaintext, LAST_RECORD])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  const header = Buffer.alloc(HEADER_BYTES - POINT_BYTES);
  Buffer.from(salt).copy(header);
  header.writeUInt32BE(RECORD_SIZE, SALT_BYTES);
  header.writeUInt8(POINT_BYTES, SALT_BYTES + 4);
  return Buffer.concat([header, senderPublic, record]);
}
