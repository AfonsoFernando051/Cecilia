import { describe, expect, it } from 'vitest';
import {
  sharedSetlistCodeFromFragment,
  sharedSetlistCodeFromText,
  sharedSetlistLink,
} from './shared-setlist-link';

const CODE = 'Abc123_-Abc123_-Abc123_-Abc123_-';

describe('shared repertoire links (BR39)', () => {
  it('puts the code in the fragment, which never reaches a server', () => {
    expect(sharedSetlistLink('https://cecilia.app.br/events', CODE)).toBe(
      `https://cecilia.app.br/shared-setlist#code=${CODE}`,
    );
  });

  it('refuses an origin that is not a web page or a code with other characters', () => {
    expect(sharedSetlistLink('javascript:alert(1)', CODE)).toBeNull();
    expect(sharedSetlistLink('not a url', CODE)).toBeNull();
    expect(sharedSetlistLink('https://cecilia.app.br', 'a b')).toBeNull();
  });

  it('reads a single well-formed code from the fragment', () => {
    expect(sharedSetlistCodeFromFragment(`#code=${CODE}`)).toBe(CODE);
    expect(sharedSetlistCodeFromFragment(`code=${CODE}`)).toBe(CODE);
    expect(sharedSetlistCodeFromFragment(`#code=${CODE}&code=${CODE}`)).toBeNull();
    expect(sharedSetlistCodeFromFragment('#code=short')).toBeNull();
    expect(sharedSetlistCodeFromFragment('')).toBeNull();
  });

  it('accepts the whole link or the bare code, as someone pastes it', () => {
    expect(sharedSetlistCodeFromText(` https://cecilia.app.br/shared-setlist#code=${CODE} `)).toBe(
      CODE,
    );
    expect(sharedSetlistCodeFromText(CODE)).toBe(CODE);
    expect(sharedSetlistCodeFromText('https://cecilia.app.br/invite#code=x')).toBeNull();
    expect(sharedSetlistCodeFromText('')).toBeNull();
  });
});
