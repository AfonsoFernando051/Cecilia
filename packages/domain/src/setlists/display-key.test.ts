import { describe, expect, it } from 'vitest';
import { resolveDisplayKey } from './display-key';

describe('resolveDisplayKey', () => {
  it('uses the event key when there is no personal preference', () => {
    expect(resolveDisplayKey({ eventKey: 'G', personalKey: null })).toEqual({
      key: 'G',
      source: 'event',
    });
  });

  it('gives precedence to the personal key for individual reading', () => {
    expect(resolveDisplayKey({ eventKey: 'G', personalKey: 'A' })).toEqual({
      key: 'A',
      source: 'personal',
    });
  });

  it('treats a personal key equal to the event key as the event key', () => {
    expect(resolveDisplayKey({ eventKey: 'G', personalKey: 'G' })).toEqual({
      key: 'G',
      source: 'event',
    });
  });
});
