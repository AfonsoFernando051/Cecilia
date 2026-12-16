import { describe, expect, it } from 'vitest';
import { readZip } from './read-zip';
import { zipArchive } from './zip-archive';

describe('zip archive', () => {
  const files = [
    { path: '[Content_Types].xml', data: '<Types/>' },
    { path: 'ppt/slides/slide1.xml', data: '<p:sld>Glória a Deus nas alturas</p:sld>' },
  ];

  it('packs each file under its path, in order, for any ZIP reader', () => {
    expect(readZip(zipArchive(files))).toEqual([
      ['[Content_Types].xml', '<Types/>'],
      ['ppt/slides/slide1.xml', '<p:sld>Glória a Deus nas alturas</p:sld>'],
    ]);
  });

  it('gives the same bytes for the same files, with no clock inside', () => {
    expect(zipArchive(files).equals(zipArchive(files))).toBe(true);
  });

  it('compresses what repeats', () => {
    const data = '<a:p>Aleluia</a:p>'.repeat(200);

    expect(zipArchive([{ path: 'slide.xml', data }]).length).toBeLessThan(data.length / 10);
  });
});
