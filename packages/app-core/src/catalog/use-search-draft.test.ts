import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TYPING_PAUSE_MS, useSearchDraft } from './use-search-draft';

function renderDraft(query = '') {
  const onSearch = vi.fn<(query: string) => void>();
  const hook = renderHook(({ query: current }) => useSearchDraft(current, onSearch), {
    initialProps: { query },
  });
  return { onSearch, ...hook };
}

describe('useSearchDraft', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts with the search already made', () => {
    const { result } = renderDraft('pao');

    expect(result.current.draft).toBe('pao');
  });

  it('searches once the person stops typing', () => {
    const { result, onSearch } = renderDraft();

    act(() => result.current.change('l'));
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS / 2));
    act(() => result.current.change('luz'));
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS - 1));
    expect(onSearch).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('luz');
  });

  it('searches at once when the search is sent, and not again after the pause', () => {
    const { result, onSearch } = renderDraft();

    act(() => result.current.change('luz'));
    act(() => result.current.submit());
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS));

    expect(onSearch).toHaveBeenCalledExactlyOnceWith('luz');
  });

  it('follows a search changed outside the field, without searching again', () => {
    const { result, rerender, onSearch } = renderDraft('pao');

    rerender({ query: '' });
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS));

    expect(result.current.draft).toBe('');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('keeps what is still being typed when the search it sent comes back', () => {
    const { result, rerender, onSearch } = renderDraft();
    act(() => result.current.change('lu'));
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS));
    act(() => result.current.change('luz'));

    rerender({ query: 'lu' });

    expect(result.current.draft).toBe('luz');
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS));
    expect(onSearch).toHaveBeenLastCalledWith('luz');
  });

  it('goes back to the search on screen when what is being typed is dropped', () => {
    const { result, onSearch } = renderDraft('pao');
    act(() => result.current.change('luz'));

    act(() => result.current.discard());
    act(() => vi.advanceTimersByTime(TYPING_PAUSE_MS));

    expect(result.current.draft).toBe('pao');
    expect(onSearch).not.toHaveBeenCalled();
  });
});
