import { describe, expect, it } from 'vitest';
import { validateManifest, type OfflineManifest } from './manifest';

const fakeHash = (content: string) => `h:${content.length}:${content}`;

const item = (itemKey: string, songVersionId: string, content: string) => ({
  itemKey,
  songVersionId,
  hash: fakeHash(content),
  songTitle: 'Exemplo',
  originalKey: 'G',
  eventKey: 'A',
  moment: null,
  momentName: null,
  referenceUrl: null,
});

const manifest: OfflineManifest = {
  eventId: 'e1',
  eventTitle: 'Missa de exemplo',
  revision: 3,
  validUntil: '2026-12-08T12:00:00.000Z',
  items: [item('a', 'v1', '[G]um'), item('b', 'v2', '[C]dois')],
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
