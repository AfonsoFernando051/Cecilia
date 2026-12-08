import type { SetlistItem } from '@missa/domain';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useReferenceEditor } from './use-reference-editor';

const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
const item: SetlistItem = {
  itemKey: 'k1',
  songId: 's1',
  songVersionId: 'v1',
  moment: null,
  momentName: null,
  eventKey: 'G',
  referenceUrl: null,
};

function edit(referenceUrl: string | null = null) {
  const dispatch = vi.fn();
  const { result } = renderHook(() => useReferenceEditor({ ...item, referenceUrl }, dispatch));
  const type = (text: string) => {
    act(() => result.current.open());
    act(() => result.current.change(text));
    act(() => result.current.confirm());
  };
  return { result, dispatch, type };
}

describe('useReferenceEditor', () => {
  it('adds a link to the item', () => {
    const { result, dispatch, type } = edit();

    type(` ${YOUTUBE} `);

    expect(dispatch).toHaveBeenCalledWith({
      type: 'set-reference',
      itemKey: 'k1',
      referenceUrl: YOUTUBE,
    });
    expect(result.current.editing).toBe(false);
  });

  it('explains a link that is not accepted and keeps it for correction', () => {
    const { result, dispatch, type } = edit();

    type('https://example.test/video');

    expect(dispatch).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      editing: true,
      text: 'https://example.test/video',
      error: 'Use um link https de vídeo do YouTube ou de faixa do Spotify.',
    });
  });

  it('names the service of the current link and starts the change from it', () => {
    const { result } = edit(YOUTUBE);

    expect(result.current.provider).toBe('YouTube');
    act(() => result.current.open());

    expect(result.current.text).toBe(YOUTUBE);
  });

  it('removes the link', () => {
    const { result, dispatch } = edit(YOUTUBE);

    act(() => result.current.remove());

    expect(dispatch).toHaveBeenCalledWith({
      type: 'set-reference',
      itemKey: 'k1',
      referenceUrl: null,
    });
  });

  it('forgets what was typed when cancelled', () => {
    const { result, dispatch } = edit();
    act(() => result.current.open());
    act(() => result.current.change(YOUTUBE));

    act(() => result.current.cancel());
    act(() => result.current.open());

    expect(result.current.text).toBe('');
    expect(dispatch).not.toHaveBeenCalled();
  });
});
