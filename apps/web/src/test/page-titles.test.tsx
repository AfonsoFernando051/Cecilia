import * as Catalog from '@missa/i18n';
import type { Metadata } from 'next';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import RootLayout, { metadata as rootMetadata } from '../app/layout';

// As páginas são de servidor e leem o idioma direto do pacote: o teste troca o idioma lá.
vi.mock('@missa/i18n', async (importActual) => {
  const actual = await importActual<typeof Catalog>();
  return {
    ...actual,
    interfaceMessages: { ...actual.pseudoMessages(actual.ptBR), locale: 'en-US' },
  };
});

vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-nonce': 'test' }) }));

const pages = import.meta.glob<{ metadata?: Metadata }>('../app/**/page.tsx', { eager: true });

/** Os textos de `metadata`; `%s` é onde o Next põe o título da página. */
function textsOf(metadata: Metadata): string[] {
  const { title, description } = metadata;
  const titles =
    typeof title === 'object' && title && 'default' in title
      ? [title.default, (title as { template?: string }).template?.replace('%s', '')]
      : [title];
  return [...titles, description].filter((text): text is string => typeof text === 'string');
}

describe('page metadata in another language', () => {
  const entries = Object.entries(pages).flatMap(([path, page]) =>
    page.metadata ? [[path, page.metadata] as const] : [],
  );

  it('finds the pages', () => {
    expect(entries.length).toBeGreaterThan(20);
  });

  it.each(entries)('%s', (_path, metadata) => {
    expect(Catalog.textsOutsideTheCatalog(textsOf(metadata), [])).toEqual([]);
  });

  it('the name and description of the application', () => {
    expect(Catalog.textsOutsideTheCatalog(textsOf(rootMetadata), [])).toEqual([]);
  });

  it('declares the language and translates the skip link', async () => {
    const markup = renderToStaticMarkup(await RootLayout({ children: null }));

    expect(markup).toContain('<html lang="en-US"');
    expect(markup).toContain('<script nonce="test"');
    expect(markup).toContain('⟦Pular para o conteúdo⟧');
  });
});
