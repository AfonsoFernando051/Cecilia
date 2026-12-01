import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWrapper } from '../test/wrapper';
import { useSetlistEditor } from './use-setlist-editor';

describe('useSetlistEditor', () => {
  it('keeps earlier edits when a stale dispatch is called later', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    const { result } = renderHook(() => useSetlistEditor(MOCK_IDS.events.sundayMass), {
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.server).toBeDefined());
    const { dispatch } = result.current;

    // A escolha de uma música é assíncrona e usa o dispatch de uma renderização anterior.
    act(() => dispatch({ type: 'set-key', itemKey: 'sm-1', key: 'A' }));
    act(() => dispatch({ type: 'set-key', itemKey: 'sm-2', key: 'Cm' }));

    const keys = result.current.draft.items.slice(0, 2).map((item) => item.eventKey);
    expect(keys).toEqual(['A', 'Cm']);
  });
});
