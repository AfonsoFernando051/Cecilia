import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useReferenceA4 } from './use-reference-a4';

const KEY = 'missa-tuner-reference-a4';

afterEach(() => vi.restoreAllMocks());

describe('useReferenceA4', () => {
  it('starts at 440 Hz when nothing was saved', () => {
    const { result } = renderHook(() => useReferenceA4());

    expect(result.current.referenceA4).toBe(440);
  });

  it('reads the reference saved in this browser', () => {
    window.localStorage.setItem(KEY, '432');

    const { result } = renderHook(() => useReferenceA4());

    expect(result.current.referenceA4).toBe(432);
  });

  it.each(['429', '451', '440.5', 'lá', ''])('ignores a saved value of "%s"', (saved) => {
    window.localStorage.setItem(KEY, saved);

    const { result } = renderHook(() => useReferenceA4());

    expect(result.current.referenceA4).toBe(440);
  });

  it('keeps the new reference for the next visit', () => {
    const { result } = renderHook(() => useReferenceA4());

    act(() => result.current.setReferenceA4(445));

    expect(result.current.referenceA4).toBe(445);
    expect(renderHook(() => useReferenceA4()).result.current.referenceA4).toBe(445);
  });

  it('refuses a reference outside 430 to 450 Hz', () => {
    const { result } = renderHook(() => useReferenceA4());

    act(() => result.current.setReferenceA4(460));

    expect(result.current.referenceA4).toBe(440);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('still changes for this visit when the browser blocks the storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const { result } = renderHook(() => useReferenceA4());
    expect(result.current.referenceA4).toBe(440);

    act(() => result.current.setReferenceA4(438));

    expect(result.current.referenceA4).toBe(438);
  });
});
