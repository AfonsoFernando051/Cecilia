import { afterEach, describe, expect, it } from 'vitest';
import { rememberedLibraryHref, rememberLibraryHref } from './library-location';

afterEach(() => window.sessionStorage.clear());

describe('the library the reader came from', () => {
  it('is the bare library before anything is remembered', () => {
    expect(rememberedLibraryHref()).toBe('/songs');
  });

  it('is the last search, filter and page seen', () => {
    rememberLibraryHref('/songs?q=a+barca&page=2');

    expect(rememberedLibraryHref()).toBe('/songs?q=a+barca&page=2');
  });

  it('ignores a stored address that is not of the library', () => {
    window.sessionStorage.setItem('cecilia.library', 'https://example.test/songs');

    expect(rememberedLibraryHref()).toBe('/songs');
  });
});
