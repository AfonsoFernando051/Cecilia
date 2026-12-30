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

  it('lists what opens without an account: the presentation and the song lists with songs', () => {
    expect(sitemapEntries({ moments: ['entrance'], seasons: ['lent'] })).toEqual([
      { url: 'https://appcecilia.com.br/about' },
      { url: 'https://appcecilia.com.br/transpositor' },
      { url: 'https://appcecilia.com.br/capotraste' },
      { url: 'https://appcecilia.com.br/manual' },
      { url: 'https://appcecilia.com.br/guias/repertorio-para-missa' },
      { url: 'https://appcecilia.com.br/guias/ensaio-ministerio-de-musica' },
      { url: 'https://appcecilia.com.br/guias/transpor-cifra' },
      { url: 'https://appcecilia.com.br/musicas' },
      { url: 'https://appcecilia.com.br/musicas/entrada' },
      { url: 'https://appcecilia.com.br/musicas/quaresma' },
    ]);
  });

  it('leaves out the index of the lists while there is no list', () => {
    expect(sitemapEntries({ moments: [], seasons: [] })).toEqual([
      { url: 'https://appcecilia.com.br/about' },
      { url: 'https://appcecilia.com.br/transpositor' },
      { url: 'https://appcecilia.com.br/capotraste' },
      { url: 'https://appcecilia.com.br/manual' },
      { url: 'https://appcecilia.com.br/guias/repertorio-para-missa' },
      { url: 'https://appcecilia.com.br/guias/ensaio-ministerio-de-musica' },
      { url: 'https://appcecilia.com.br/guias/transpor-cifra' },
    ]);
  });
});
