import { describe, expect, it } from 'vitest';
import { decryptPushMessage, fakeBrowser } from '../../../test/web-push-browser';
import { encryptPushMessage, isReceiverKey, MAX_PLAINTEXT_BYTES } from './web-push-encryption';

/** O exemplo da RFC 8291 (seção 5 e Apêndice A). */
const rfc = {
  plaintext: 'When I grow up, I want to be a watermelon',
  senderPrivateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  receiverPublicKey:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  receiverPrivateKey: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  message:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

const bytes = (base64url: string) => Buffer.from(base64url, 'base64url');

describe('encryptPushMessage (RFC 8291)', () => {
  it('produces the message of the RFC example from its keys and salt', () => {
    const message = encryptPushMessage(
      Buffer.from(rfc.plaintext),
      { p256dh: bytes(rfc.receiverPublicKey), auth: bytes(rfc.auth) },
      { salt: bytes(rfc.salt), senderPrivateKey: bytes(rfc.senderPrivateKey) },
    );

    expect(message.toString('base64url')).toBe(rfc.message);
  });

  it('is read back by the browser of the RFC example, as the test browser reads it', () => {
    const plaintext = decryptPushMessage(bytes(rfc.message), {
      privateKey: bytes(rfc.receiverPrivateKey),
      auth: bytes(rfc.auth),
    });

    expect(plaintext.toString()).toBe(rfc.plaintext);
  });

  it('uses a new salt and sender key for every message', () => {
    const browser = fakeBrowser();
    const receiver = { p256dh: bytes(browser.keys.p256dh), auth: bytes(browser.keys.auth) };

    const first = encryptPushMessage(Buffer.from('aviso'), receiver);
    const second = encryptPushMessage(Buffer.from('aviso'), receiver);

    expect(browser.decrypt(first)).toBe('aviso');
    expect(browser.decrypt(second)).toBe('aviso');
    expect(first.subarray(0, 86).equals(second.subarray(0, 86))).toBe(false);
  });

  it('refuses a message that does not fit in one record of 4096 octets', () => {
    const browser = fakeBrowser();
    const receiver = { p256dh: bytes(browser.keys.p256dh), auth: bytes(browser.keys.auth) };

    expect(encryptPushMessage(Buffer.alloc(MAX_PLAINTEXT_BYTES), receiver)).toHaveLength(4096);
    expect(() => encryptPushMessage(Buffer.alloc(MAX_PLAINTEXT_BYTES + 1), receiver)).toThrow();
  });
});

describe('isReceiverKey', () => {
  it('accepts an uncompressed P-256 point and refuses one off the curve', () => {
    const point = bytes(rfc.receiverPublicKey);
    const offCurve = Buffer.from(point);
    offCurve[40] = (offCurve[40] ?? 0) ^ 1;

    expect(isReceiverKey(point)).toBe(true);
    expect(isReceiverKey(offCurve)).toBe(false);
    expect(isReceiverKey(point.subarray(0, 33))).toBe(false);
  });
});
