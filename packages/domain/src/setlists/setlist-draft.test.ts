import { describe, expect, it } from 'vitest';
import { hasUnpublishedChanges, publishRevision, setlistDraftReducer } from './setlist-draft';
import type { SetlistItem } from './types';

const item = (itemKey: string, overrides: Partial<SetlistItem> = {}): SetlistItem => ({
  itemKey,
  songId: `song-${itemKey}`,
  songVersionId: `version-${itemKey}`,
  moment: 'entrance',
  momentName: null,
  referenceUrl: null,
  eventKey: 'G',
  ...overrides,
});

const keys = (items: readonly SetlistItem[]) => items.map((i) => i.itemKey);

describe('setlistDraftReducer', () => {
  const draft = { items: [item('a'), item('b'), item('c')] };

  it('adds an item at the end', () => {
    expect(keys(setlistDraftReducer(draft, { type: 'add', item: item('d') }).items)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });

  it('removes an item', () => {
    expect(keys(setlistDraftReducer(draft, { type: 'remove', itemKey: 'b' }).items)).toEqual([
      'a',
      'c',
    ]);
  });

  it('repeats a song right after the original with a new item key', () => {
    const next = setlistDraftReducer(draft, { type: 'repeat', itemKey: 'a', newItemKey: 'a2' });

    expect(keys(next.items)).toEqual(['a', 'a2', 'b', 'c']);
    expect(next.items[1]).toEqual({ ...item('a'), itemKey: 'a2' });
  });

  it('sets and removes the reference link of one occurrence only', () => {
    const url = 'https://youtu.be/abcDEF12_-3';
    const twice = setlistDraftReducer(draft, { type: 'repeat', itemKey: 'a', newItemKey: 'a2' });

    const linked = setlistDraftReducer(twice, {
      type: 'set-reference',
      itemKey: 'a2',
      referenceUrl: url,
    });

    expect(linked.items.map((i) => i.referenceUrl)).toEqual([null, url, null, null]);
    const removed = setlistDraftReducer(linked, {
      type: 'set-reference',
      itemKey: 'a2',
      referenceUrl: null,
    });
    expect(removed.items[1]?.referenceUrl).toBeNull();
  });

  it('moves items up and down', () => {
    expect(
      keys(setlistDraftReducer(draft, { type: 'move', itemKey: 'c', offset: -1 }).items),
    ).toEqual(['a', 'c', 'b']);
    expect(
      keys(setlistDraftReducer(draft, { type: 'move', itemKey: 'a', offset: 1 }).items),
    ).toEqual(['b', 'a', 'c']);
  });

  it('ignores moves beyond the edges', () => {
    expect(setlistDraftReducer(draft, { type: 'move', itemKey: 'a', offset: -1 })).toBe(draft);
    expect(setlistDraftReducer(draft, { type: 'move', itemKey: 'c', offset: 1 })).toBe(draft);
  });

  it('changes the key of one item only', () => {
    const next = setlistDraftReducer(draft, { type: 'set-key', itemKey: 'b', key: 'Bb' });

    expect(next.items.map((i) => i.eventKey)).toEqual(['G', 'Bb', 'G']);
  });

  it('changes the liturgical moment of an item', () => {
    const next = setlistDraftReducer(draft, { type: 'set-moment', itemKey: 'a', moment: 'final' });

    expect(next.items[0]?.moment).toBe('final');
  });

  it('returns the same draft for unknown items', () => {
    expect(setlistDraftReducer(draft, { type: 'remove', itemKey: 'zz' })).toBe(draft);
    expect(setlistDraftReducer(draft, { type: 'set-key', itemKey: 'zz', key: 'A' })).toBe(draft);
  });

  it('replaces all items on reset', () => {
    expect(keys(setlistDraftReducer(draft, { type: 'reset', items: [item('x')] }).items)).toEqual([
      'x',
    ]);
  });

  describe('insert-by-moment', () => {
    const ordered = {
      items: [item('in', { moment: 'entrance' }), item('co', { moment: 'communion' })],
    };
    const insert = (draftToUse: typeof ordered, itemKey: string, moment: SetlistItem['moment']) =>
      keys(
        setlistDraftReducer(draftToUse, {
          type: 'insert-by-moment',
          item: item(itemKey, { moment }),
        }).items,
      );

    it('places the item before the first later moment of the template', () => {
      expect(insert(ordered, 'of', 'offertory')).toEqual(['in', 'of', 'co']);
      expect(insert(ordered, 'pe', 'penitential')).toEqual(['in', 'pe', 'co']);
    });

    it('places an item of the same moment after the existing ones', () => {
      expect(insert(ordered, 'in2', 'entrance')).toEqual(['in', 'in2', 'co']);
    });

    it('appends when no later moment exists or the item has no moment', () => {
      expect(insert(ordered, 'fi', 'final')).toEqual(['in', 'co', 'fi']);
      expect(insert(ordered, 'free', null)).toEqual(['in', 'co', 'free']);
    });

    it('ignores items without a moment when looking for the position', () => {
      const withFree = {
        items: [item('free', { moment: null }), item('co', { moment: 'communion' })],
      };
      expect(insert(withFree, 'in', 'entrance')).toEqual(['free', 'in', 'co']);
    });
  });

  it('never mutates the previous draft', () => {
    const snapshot = JSON.stringify(draft);
    setlistDraftReducer(draft, { type: 'move', itemKey: 'a', offset: 1 });
    setlistDraftReducer(draft, { type: 'set-key', itemKey: 'a', key: 'A' });
    expect(JSON.stringify(draft)).toBe(snapshot);
  });
});

describe('publishRevision', () => {
  const publishedAt = '2026-12-01T12:00:00.000Z';

  it('creates the first revision from the draft', () => {
    const result = publishRevision({
      draft: { items: [item('a')] },
      previous: null,
      id: 'rev-1',
      publishedAt,
      publishedBy: 'u1',
    });

    expect(result).toEqual({
      ok: true,
      value: { id: 'rev-1', number: 1, items: [item('a')], publishedAt, publishedBy: 'u1' },
    });
  });

  it('increments the revision number', () => {
    const first = publishRevision({
      draft: { items: [item('a')] },
      previous: null,
      id: 'rev-1',
      publishedAt,
      publishedBy: 'u1',
    });
    const second =
      first.ok &&
      publishRevision({
        draft: { items: [item('b')] },
        previous: first.value,
        id: 'rev-2',
        publishedAt,
        publishedBy: 'u1',
      });

    expect(second && second.ok && second.value.number).toBe(2);
  });

  it('refuses to publish an empty setlist', () => {
    expect(
      publishRevision({
        draft: { items: [] },
        previous: null,
        id: 'r',
        publishedAt,
        publishedBy: 'u1',
      }),
    ).toEqual({ ok: false, error: 'empty-setlist' });
  });

  it('keeps the published revision unchanged when the draft is edited afterwards', () => {
    const draft = { items: [item('a')] };
    const result = publishRevision({
      draft,
      previous: null,
      id: 'rev-1',
      publishedAt,
      publishedBy: 'u1',
    });
    const edited = setlistDraftReducer(draft, { type: 'set-key', itemKey: 'a', key: 'D' });

    expect(edited.items[0]?.eventKey).toBe('D');
    expect(result.ok && result.value.items[0]?.eventKey).toBe('G');
    expect(result.ok && Object.isFrozen(result.value.items[0])).toBe(true);
  });
});

describe('hasUnpublishedChanges', () => {
  const published = {
    id: 'r1',
    number: 1,
    items: [item('a'), item('b')],
    publishedAt: '',
    publishedBy: '',
  };

  it('is true when nothing was published yet', () => {
    expect(hasUnpublishedChanges({ items: [item('a')] }, null)).toBe(true);
  });

  it('is false when the draft matches the published revision', () => {
    expect(hasUnpublishedChanges({ items: [item('a'), item('b')] }, published)).toBe(false);
  });

  it('treats a changed reference link as an unpublished change', () => {
    const referenceUrl = 'https://youtu.be/abcDEF12_-3';
    const draft = { items: [item('a', { referenceUrl }), item('b')] };

    expect(hasUnpublishedChanges(draft, published)).toBe(true);
  });

  it('keeps the link in the published revision', () => {
    const referenceUrl = 'https://youtu.be/abcDEF12_-3';
    const result = publishRevision({
      draft: { items: [item('a', { referenceUrl })] },
      previous: null,
      id: 'r1',
      publishedAt: '2026-12-07T12:00:00.000Z',
      publishedBy: 'ana',
    });

    expect(result.ok && result.value.items[0]?.referenceUrl).toBe(referenceUrl);
  });

  it('detects order, key and song changes', () => {
    expect(hasUnpublishedChanges({ items: [item('b'), item('a')] }, published)).toBe(true);
    expect(
      hasUnpublishedChanges({ items: [item('a', { eventKey: 'A' }), item('b')] }, published),
    ).toBe(true);
    expect(hasUnpublishedChanges({ items: [item('a')] }, published)).toBe(true);
  });
});
