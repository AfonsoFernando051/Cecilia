import { describe, expect, it } from 'vitest';
import { backPathOf, tunerPath } from './back-path';

describe('the way back from the tuner', () => {
  it('returns to a place of the app, with its query', () => {
    expect(backPathOf('/play/event-1?item=3')).toBe('/play/event-1?item=3');
    expect(tunerPath('/play/event-1?item=3')).toBe('/tuner?back=%2Fplay%2Fevent-1%3Fitem%3D3');
  });

  it('keeps the fragment, where a shared repertoire carries its code (BR39)', () => {
    expect(backPathOf('/play/shared#code=abc&item=2')).toBe('/play/shared#code=abc&item=2');
  });

  it('leads anywhere else to the start', () => {
    expect(backPathOf('https://outro.site/play')).toBe('/');
    expect(backPathOf('//outro.site/play')).toBe('/');
    expect(backPathOf(null)).toBe('/');
  });
});
