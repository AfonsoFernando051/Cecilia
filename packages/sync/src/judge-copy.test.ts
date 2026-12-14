import { describe, expect, it } from 'vitest';
import { judgeCopy } from './judge-copy';
import type { ManifestItem, OfflineManifest } from './manifest';

const itemOf = (n: number, hash = `${n}`.repeat(64).slice(0, 64)): ManifestItem => ({
  itemKey: `item-${n}`,
  songVersionId: `version-${n}`,
  hash,
  songTitle: `Canto ${n} (fictício)`,
  originalKey: 'G',
  eventKey: 'G',
  moment: null,
  momentName: null,
});

const manifestOf = (
  revision: number,
  items: readonly ManifestItem[],
  validUntil = '2026-12-13T12:00:00.000Z',
): OfflineManifest => ({
  eventId: 'event-1',
  eventTitle: 'Missa das 10h',
  revision,
  validUntil,
  items,
});

describe('judgeCopy', () => {
  const copy = manifestOf(3, [itemOf(1), itemOf(2)]);

  it('finds the copy current when the server delivers the same revision and the same songs', () => {
    expect(judgeCopy(copy, manifestOf(3, [itemOf(1), itemOf(2)]))).toBe('current');
  });

  it('does not mind a longer validity: the same content is still the same copy', () => {
    expect(judgeCopy(copy, manifestOf(3, [itemOf(1), itemOf(2)], '2026-12-20T12:00:00.000Z'))).toBe(
      'current',
    );
  });

  it('finds the copy superseded by a newer revision', () => {
    expect(judgeCopy(copy, manifestOf(4, [itemOf(1), itemOf(3)]))).toBe('superseded');
  });

  it('prefers the newer revision even when it no longer has a song of the copy', () => {
    // Trocar a cópia inteira já tira a música antiga do aparelho: não é retirada.
    expect(judgeCopy(copy, manifestOf(4, [itemOf(1)]))).toBe('superseded');
  });

  it('finds the copy withdrawn when the server stops delivering one of its songs', () => {
    expect(judgeCopy(copy, manifestOf(3, [itemOf(1)]))).toBe('withdrawn');
  });

  it('finds the copy withdrawn when the server delivers nothing of it any more', () => {
    expect(judgeCopy(copy, manifestOf(3, []))).toBe('withdrawn');
  });

  it('finds the copy withdrawn when a song now has other content under the same version', () => {
    expect(judgeCopy(copy, manifestOf(3, [itemOf(1), itemOf(2, 'f'.repeat(64))]))).toBe(
      'withdrawn',
    );
  });

  it('finds the copy superseded when the server now also delivers a song the copy lacks', () => {
    // Uma autorização offline concedida depois amplia o que o aparelho pode guardar.
    const partial = manifestOf(3, [itemOf(1)]);

    expect(judgeCopy(partial, manifestOf(3, [itemOf(1), itemOf(2)]))).toBe('superseded');
  });

  it('keeps a copy that is ahead of the server, instead of going back', () => {
    expect(judgeCopy(manifestOf(5, [itemOf(1)]), manifestOf(4, [itemOf(1)]))).toBe('ahead');
  });

  it('tells apart two items of the same song in different positions of the setlist', () => {
    const twice = manifestOf(3, [itemOf(1), { ...itemOf(1), itemKey: 'item-1-again' }]);

    expect(judgeCopy(twice, manifestOf(3, [itemOf(1)]))).toBe('withdrawn');
  });
});

describe('judgeCopy of a playlist copy (BR34)', () => {
  const playlist = (revision: number, items: readonly ManifestItem[]): OfflineManifest => ({
    ...manifestOf(revision, items),
    kind: 'playlist',
  });
  const copy = playlist(2, [itemOf(1), itemOf(2)]);

  it('finds the copy current when nothing changed', () => {
    expect(judgeCopy(copy, playlist(2, [itemOf(1), itemOf(2)]))).toBe('current');
  });

  it('replaces the copy when a song got a new version, though the revision is the same', () => {
    // A playlist guarda a música, não a versão: a revisão dela não sobe com a versão nova.
    expect(judgeCopy(copy, playlist(2, [itemOf(1), itemOf(2, 'f'.repeat(64))]))).toBe('superseded');
  });

  it('replaces the copy when a song was withdrawn, so it leaves the device', () => {
    expect(judgeCopy(copy, playlist(2, [itemOf(1)]))).toBe('superseded');
  });

  it('replaces the copy when the server brings a song the copy lacks', () => {
    expect(judgeCopy(copy, playlist(2, [itemOf(1), itemOf(2), itemOf(3)]))).toBe('superseded');
  });

  it('keeps a copy newer than the server', () => {
    expect(judgeCopy(playlist(5, [itemOf(1)]), playlist(4, [itemOf(1)]))).toBe('ahead');
  });

  it('still judges an event copy as before: a missing song is a withdrawal', () => {
    expect(judgeCopy(manifestOf(2, [itemOf(1), itemOf(2)]), manifestOf(2, [itemOf(1)]))).toBe(
      'withdrawn',
    );
  });
});
