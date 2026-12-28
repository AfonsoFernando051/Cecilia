import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { robotsFor } from '../features/public-site/search-engines';

export default async function robots(): Promise<MetadataRoute.Robots> {
  return robotsFor((await headers()).get('host'));
}
