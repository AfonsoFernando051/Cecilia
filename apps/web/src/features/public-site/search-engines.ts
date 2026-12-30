import type { PublicSongLists } from '@missa/api-client';
import type { MetadataRoute } from 'next';
import { LISTS_PATH, pathOf } from '../song-lists/list-address';
import { guides } from './guides';
import { siteOrigin } from './site-origin';

/** Homologação e máquinas de desenvolvimento ficam fora dos buscadores: só a produção aparece. */
export function robotsFor(host: string | null): MetadataRoute.Robots {
  if (host !== new URL(siteOrigin).host) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}

/**
 * O que abre sem conta e vale para a busca: a apresentação, os guias e as listas que têm música (RF05).
 * As demais páginas pedem conta ou não são para busca.
 */
export function sitemapEntries({ moments, seasons }: PublicSongLists): MetadataRoute.Sitemap {
  const lists = [
    ...moments.map((moment) => pathOf({ moment })),
    ...seasons.map((season) => pathOf({ season })),
  ];
  const paths = [
    '/about',
    '/transpositor',
    '/capotraste',
    '/manual',
    ...guides.map((guide) => guide.path),
    ...(lists.length > 0 ? [LISTS_PATH, ...lists] : []),
  ];
  return paths.map((path) => ({ url: `${siteOrigin}${path}` }));
}
