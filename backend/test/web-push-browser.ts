import {
  createDecipheriv,
  createECDH,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

/**
 * O lado do navegador no Web Push, só para os testes: as chaves da inscrição e a decifração do
 * aviso (RFC 8291 e RFC 8188), escrita à parte do código do servidor para conferi-lo.
 */

const HEADER_BYTES = 21;
const TAG_BYTES = 16;
const LAST_RECORD = 2;

const derive = (key: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number) =>
  Buffer.from(hkdfSync('sha256', key, salt, info, length));

const text = (value: string) => Buffer.from(value, 'latin1');

export interface Receiver {
  /** Chave privada P-256 do navegador, 32 bytes. */
  readonly privateKey: Uint8Array;
  readonly auth: Uint8Array;
}

/** Decifra uma mensagem `aes128gcm` de um registro só, como o navegador. */
export function decryptPushMessage(body: Uint8Array, receiver: Receiver): Buffer {
  const message = Buffer.from(body);
  const salt = message.subarray(0, 16);
  const recordSize = message.readUInt32BE(16);
  const idLength = message.readUInt8(20);
  const senderPublic = message.subarray(HEADER_BYTES, HEADER_BYTES + idLength);
  const record = message.subarray(HEADER_BYTES + idLength);
  if (record.length > recordSize) throw new Error('More than one record');

  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(receiver.privateKey);
  const receiverPublic = ecdh.getPublicKey();
  const keyInfo = Buffer.concat([text('WebPush: info\0'), receiverPublic, senderPublic]);
  const ikm = derive(ecdh.computeSecret(senderPublic), receiver.auth, keyInfo, 32);
  const cek = derive(ikm, salt, text('Content-Encoding: aes128gcm\0'), 16);
  const nonce = derive(ikm, salt, text('Content-Encoding: nonce\0'), 12);

  const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(record.subarray(record.length - TAG_BYTES));
  const padded = Buffer.concat([
    decipher.update(record.subarray(0, record.length - TAG_BYTES)),
    decipher.final(),
  ]);
  let end = padded.length - 1;
  while (end >= 0 && padded[end] === 0) end -= 1;
  if (padded[end] !== LAST_RECORD) throw new Error('Not the last record');
  return padded.subarray(0, end);
}

export interface FakeBrowser {
  /** O que `PushSubscription.toJSON().keys` daria, em base64url. */
  readonly keys: { readonly p256dh: string; readonly auth: string };
  decrypt(body: Uint8Array): string;
}

/** Um navegador novo, com as próprias chaves, como cada inscrição de verdade. */
export function fakeBrowser(): FakeBrowser {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  const raw = (value: string | undefined) => Buffer.from(value ?? '', 'base64url');
  const receiver = { privateKey: raw(jwk.d), auth: randomBytes(16) };
  const p256dh = Buffer.concat([Buffer.from([4]), raw(jwk.x), raw(jwk.y)]);
  return {
    keys: { p256dh: p256dh.toString('base64url'), auth: receiver.auth.toString('base64url') },
    decrypt: (body) => decryptPushMessage(body, receiver).toString('utf8'),
  };
}
