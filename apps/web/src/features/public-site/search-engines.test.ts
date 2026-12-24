import { describe, expect, it } from 'vitest';
import { robotsFor, sitemapEntries } from './search-engines';

describe('what search engines may read', () => {
  it('opens production, except the API, and tells where the sitemap is', () => {
    expect(robotsFor('appcecilia.com.br')).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: '/api/' },
      sitemap: 'https://appcecilia.com.br/sitemap.xml',
    });
  });

  it.each(['cecilia-homolog.fly.dev', 'localhost:3000', 'appcecilia.com.br.example.com', null])(
    'closes every other address, like %s',
    (host) => {
      expect(robotsFor(host)).toEqual({ rules: { userAgent: '*', disallow: '/' } });
    },
  );

  it('lists only the page that says something without an account', () => {
    expect(sitemapEntries()).toEqual([{ url: 'https://appcecilia.com.br/about' }]);
  });
});
