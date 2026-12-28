import type { MetadataRoute } from 'next';
import { sitemapEntries } from '../features/public-site/search-engines';
import { publicSongs } from '../providers/public-songs';

/** Pronto a cada pedido: no build, a API não está ao alcance. */
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(await publicSongs().lists());
}
