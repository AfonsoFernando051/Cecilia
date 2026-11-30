import { describe, expect, it } from 'vitest';
import { validateManifest, type OfflineManifest } from './manifest';

const fakeHash = (content: string) => `h:${content.length}:${content}`;

const manifest: OfflineManifest = {
  eventId: 'e1',
  revision: 3,
  items: [
    { itemKey: 'a', songVersionId: 'v1', hash: fakeHash('[G]um') },
    { itemKey: 'b', songVersionId: 'v2', hash: fakeHash('[C]dois') },
  ],
};

describe('validateManifest', () => {
  it('accepts payloads that match every hash', () => {
    const payloads = { v1: '[G]um', v2: '[C]dois' };

    expect(validateManifest(manifest, payloads, fakeHash)).toEqual({ ok: true, value: payloads });
  });

  it('reports missing payloads and hash mismatches', () => {
    expect(validateManifest(manifest, { v1: '[G]alterado' }, fakeHash)).toEqual({
      ok: false,
      error: [
        { songVersionId: 'v1', problem: 'hash-mismatch' },
        { songVersionId: 'v2', problem: 'missing' },
      ],
    });
  });
});
