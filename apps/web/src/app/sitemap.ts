import type { MetadataRoute } from 'next';
import { sitemapEntries } from '../features/public-site/search-engines';

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries();
}
