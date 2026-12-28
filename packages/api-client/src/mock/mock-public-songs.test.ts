import { describe, expect, it } from 'vitest';
import { createMockPublicSongs } from './public-songs';

describe('the public song lists of the demonstration', () => {
  it('open without an account, with title, artist and key only', async () => {
    const { moments } = await createMockPublicSongs().lists();
    expect(moments).toContain('entrance');

    const { items, total } = await createMockPublicSongs().songs({ moment: 'entrance' }, 1);

    expect(items).toHaveLength(total);
    expect(total).toBeGreaterThan(0);
    for (const item of items)
      expect(Object.keys(item).sort()).toEqual(['artist', 'originalKey', 'title']);
  });

  it('show once the same title by the same artist, with the key of the main song (BR58)', async () => {
    const { moments, seasons } = await createMockPublicSongs().lists();
    const filters = [
      ...moments.map((moment) => ({ moment })),
      ...seasons.map((season) => ({ season })),
    ];

    for (const filter of filters) {
      const { items } = await createMockPublicSongs().songs(filter, 1);
      const names = items.map(({ title, artist }) => `${title} ${artist}`);
      expect(new Set(names).size).toBe(names.length);
    }
  });

  it('have nothing past the last page', async () => {
    const page = await createMockPublicSongs().songs({ moment: 'entrance' }, 2);

    expect(page.items).toEqual([]);
    expect(page.total).toBeGreaterThan(0);
  });
});
