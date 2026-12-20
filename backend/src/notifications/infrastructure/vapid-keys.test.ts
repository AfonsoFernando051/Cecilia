import { describe, expect, it } from 'vitest';
import { generateVapidKeys, vapidPublicKeyOf } from './vapid-keys';

const bytes = (base64url: string) => Buffer.from(base64url, 'base64url');

describe('VAPID keys', () => {
  it('generates a P-256 pair in base64url: the uncompressed public point and the private scalar', () => {
    const { publicKey, privateKey } = generateVapidKeys();

    expect(publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
    expect(bytes(publicKey)[0]).toBe(4);
    expect(privateKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(vapidPublicKeyOf(privateKey)).toBe(publicKey);
  });

  it('generates a different pair every time', () => {
    expect(generateVapidKeys().privateKey).not.toBe(generateVapidKeys().privateKey);
  });

  it('derives the public key of the RFC 8291 example from its private key', () => {
    expect(vapidPublicKeyOf('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw')).toBe(
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    );
  });

  it.each([
    ['text that is not base64url', 'chave privada!'],
    ['a key of another size', Buffer.alloc(31, 1).toString('base64url')],
    ['zero, which is not a valid scalar', Buffer.alloc(32).toString('base64url')],
  ])('has no public key for %s', (_case, privateKey) => {
    expect(vapidPublicKeyOf(privateKey)).toBeNull();
  });
});
