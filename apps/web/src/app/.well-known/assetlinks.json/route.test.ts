import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './route';

const original = process.env.INVITATION_ANDROID_SHA256;
const FINGERPRINT = Array.from({ length: 32 }, () => 'AB').join(':');
afterEach(() => {
  process.env.INVITATION_ANDROID_SHA256 = original;
});

describe('assetlinks.json', () => {
  it('lets the Android app open invitation and shared repertoire links (BR40)', async () => {
    process.env.INVITATION_ANDROID_SHA256 = ` ${FINGERPRINT.toLowerCase()} ,invalid`;

    expect(await GET().json()).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'br.com.cecilia',
          sha256_cert_fingerprints: [FINGERPRINT],
        },
      },
    ]);
  });

  it('is absent without a valid fingerprint', () => {
    process.env.INVITATION_ANDROID_SHA256 = 'invalid';

    expect(GET().status).toBe(404);
  });
});
