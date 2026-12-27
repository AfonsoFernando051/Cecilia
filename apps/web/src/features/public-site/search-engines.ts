import type { MetadataRoute } from 'next';
import { siteOrigin } from './site-origin';

/** Homologação e máquinas de desenvolvimento ficam fora dos buscadores: só a produção aparece. */
export function robotsFor(host: string | null): MetadataRoute.Robots {
  if (host !== new URL(siteOrigin).host) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${siteOrigin}/sitemap.xml`,
  };
}

/** Só a apresentação: as demais páginas pedem conta (RF05) ou não são para busca. */
export function sitemapEntries(): MetadataRoute.Sitemap {
  return [{ url: `${siteOrigin}/about` }];
}
