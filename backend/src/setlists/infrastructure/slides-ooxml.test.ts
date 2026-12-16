import { describe, expect, it } from 'vitest';
import type { Slide } from './plan-slides';
import { presentationFiles } from './slides-ooxml';

/** Etiquetas equilibradas e texto sem `<` nem `&` solto: o mínimo para um leitor de XML. */
function expectWellFormed(path: string, xml: string) {
  const body = xml.replace(/^<\?xml[^>]*\?>/, '');
  const stack: string[] = [];
  const tag = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g;
  let last = 0;
  for (const match of body.matchAll(tag)) {
    const text = body.slice(last, match.index);
    expect(text, `${path}: ${text}`).not.toMatch(/<|&(?!(amp|lt|gt|quot|apos);)/);
    const [, closing, name = '', , selfClosing] = match;
    if (closing) expect(stack.pop(), `${path}: </${name}>`).toBe(name);
    else if (!selfClosing) stack.push(name);
    last = (match.index ?? 0) + match[0].length;
  }
  expect(body.slice(last).trim(), path).toBe('');
  expect(stack, path).toEqual([]);
}

const slides: Slide[] = [
  { kind: 'cover', status: 'Rascunho salvo', title: 'Missa & Louvor', details: ['Salão <1>'] },
  { kind: 'song', label: '1. Entrada', title: 'Canto fictício', details: ['Tom · G'] },
  { kind: 'lyrics', lines: ['Curta'] },
  {
    kind: 'lyrics',
    lines: ['Uma linha fictícia bem mais longa do que cabe na largura do slide inteiro'],
  },
  {
    kind: 'sheet',
    part: 'Refrão',
    lines: [
      { kind: 'chords', text: '     D' },
      { kind: 'lyrics', text: 'Glória fictícia' },
      { kind: 'note', text: 'Duas vezes' },
    ],
  },
];

const files = new Map(
  presentationFiles(slides, 'Missa & Louvor').map(({ path, data }) => [path, String(data)]),
);
const slide = (number: number) => files.get(`ppt/slides/slide${number}.xml`) ?? '';
const sizes = (xml: string) =>
  [...xml.matchAll(/<a:rPr [^>]*sz="(\d+)"/g)].map(([, size]) => Number(size));

describe('PowerPoint of the setlist', () => {
  it('declares every slide, in order, with its content type and relationship', () => {
    expect([...files.keys()][0]).toBe('[Content_Types].xml');
    const presentation = files.get('ppt/presentation.xml') ?? '';
    const relationships = files.get('ppt/_rels/presentation.xml.rels') ?? '';
    for (let number = 1; number <= slides.length; number += 1) {
      expect(files.get('[Content_Types].xml')).toContain(
        `PartName="/ppt/slides/slide${number}.xml"`,
      );
      expect(relationships).toContain(`Target="slides/slide${number}.xml"`);
      expect(files.has(`ppt/slides/_rels/slide${number}.xml.rels`)).toBe(true);
    }
    expect([...presentation.matchAll(/<p:sldId id="(\d+)"/g)].map(([, id]) => id)).toEqual([
      '256',
      '257',
      '258',
      '259',
      '260',
    ]);
    expect(presentation).toContain('<p:sldSz cx="12192000" cy="6858000"/>');
  });

  it('writes well-formed XML in every part', () => {
    for (const [path, xml] of files) expectWellFormed(path, xml);
  });

  it('puts white text on a black background, in fonts every computer has', () => {
    expect(files.get('ppt/slideMasters/slideMaster1.xml')).toContain(
      '<p:bg><p:bgPr><a:solidFill><a:srgbClr val="000000"/></a:solidFill>',
    );
    expect(slide(3)).toContain('<a:srgbClr val="FFFFFF"/>');
    expect(slide(3)).toContain('<a:latin typeface="Arial"/>');
  });

  it('escapes what the text could break and keeps the event as the title of the file', () => {
    expect(slide(1)).toContain('Missa &amp; Louvor');
    expect(slide(1)).toContain('Salão &lt;1&gt;');
    expect(files.get('docProps/core.xml')).toContain('<dc:title>Missa &amp; Louvor</dc:title>');
  });

  it('shrinks the lyrics of a slide until its longest line fits the width', () => {
    const [short = 0] = sizes(slide(3));
    const [long = 0] = sizes(slide(4));

    expect(short).toBe(4800);
    expect(long).toBeLessThan(short);
    expect(long).toBeGreaterThanOrEqual(2800);
  });

  it('keeps the spaces that put each chord over its syllable, in a monospaced font', () => {
    const sheet = slide(5);

    expect(sheet).toContain('<a:t>     D</a:t>');
    expect(sheet).toContain('<a:latin typeface="Courier New"/>');
    expect(sheet).toContain('wrap="none"');
    expect(sheet).toContain('<a:t>Refrão</a:t>');
    expect(new Set(sizes(sheet).slice(1))).toEqual(new Set([2800]));
  });
});
