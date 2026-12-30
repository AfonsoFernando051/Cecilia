import { describe, expect, it } from 'vitest';
import { renderManualPdf } from './render-manual-pdf';

const chapter = (id: string) => ({
  id,
  title: `Capítulo ${id}`,
  intro: 'Introdução de exemplo.',
  topics: [{ title: 'Tarefa', steps: ['Primeiro passo.', 'Segundo passo.'], tip: 'Uma dica.' }],
});

const manualOf = (ids: string[]) => ({
  title: 'Manual de exemplo',
  intro: 'Para que serve.',
  chapters: ids.map(chapter),
});

const render = async (ids: string[]) => (await renderManualPdf(manualOf(ids))).toString('latin1');
const pages = (pdf: string) => [...pdf.matchAll(/\/Type \/Page\b/g)].length;

describe('the manual in PDF', () => {
  it('opens with a cover that has the contents, and short chapters share a page', async () => {
    const pdf = await render(['a', 'b', 'c']);

    expect(pdf.startsWith('%PDF-')).toBe(true);
    expect(pages(pdf)).toBe(2);
  });

  it('goes on to other pages when the chapters do not fit', async () => {
    expect(pages(await render(Array.from('abcdefghi')))).toBeGreaterThan(2);
  });

  it('links each line of the contents to its chapter and fills the outline of the reader', async () => {
    const pdf = await render(['a', 'b', 'c']);

    expect([...pdf.matchAll(/\/S \/GoTo/g)]).toHaveLength(3);
    expect(pdf).toContain('/Outlines');
  });

  it('declares the language, for screen readers', async () => {
    expect(await render(['a'])).toContain('/Lang (pt-BR)');
  });
});
