import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { renderWrapper } from '../test/wrapper';
import { useEventEditing, type EventEditing } from './use-event-editing';

const { events, users } = MOCK_IDS;
const changes = {
  title: 'Alterada em outro lugar',
  startsAt: '2026-12-06T14:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Capela',
};

function ready(editing: EventEditing) {
  if (editing.state !== 'ready') throw new Error(`state is ${editing.state}`);
  return editing;
}

describe('useEventEditing', () => {
  it('offers the event and its ministry name to who can manage events', async () => {
    const { result } = await renderCoreHook(() => useEventEditing(events.sundayMass));

    await waitFor(() => expect(result.current.state).toBe('ready'));
    expect(ready(result.current).event.title).toBe('Missa das 10h');
    expect(ready(result.current).ministryName).toBe('Ministério de Música Exemplo');
  });

  it('keeps the opened version until the user asks to reload', async () => {
    const { result, mock } = await renderCoreHook(() => useEventEditing(events.sundayMass));
    await waitFor(() => expect(result.current.state).toBe('ready'));

    await mock.client.events.update(events.sundayMass, changes, 1);
    expect(ready(result.current).event.version).toBe(1);
    act(() => ready(result.current).reload());

    await waitFor(() => expect(ready(result.current).event.version).toBe(2));
    expect(ready(result.current).event.title).toBe('Alterada em outro lugar');
  });

  it('closes editing when the reload finds the event cancelled', async () => {
    const { result, mock } = await renderCoreHook(() => useEventEditing(events.sundayMass));
    await waitFor(() => expect(result.current.state).toBe('ready'));

    await mock.client.events.cancel(events.sundayMass);
    act(() => ready(result.current).reload());

    await waitFor(() => expect(result.current.state).toBe('cancelled'));
  });

  it('refuses members without the capability', async () => {
    const { result } = await renderCoreHook(() => useEventEditing(events.sundayMass), {
      userId: users.bruno,
    });

    await waitFor(() => expect(result.current.state).toBe('forbidden'));
  });

  it('does not open a cancelled event', async () => {
    const { result } = await renderCoreHook(() => useEventEditing(events.cancelledMass));

    await waitFor(() => expect(result.current.state).toBe('cancelled'));
  });

  it('reports a failure to load and retries', async () => {
    const { result, mock } = await renderCoreHook(() => useEventEditing(events.sundayMass), {
      offline: true,
    });
    await waitFor(() => expect(result.current.state).toBe('error'));

    mock.controls.set({ offline: false });
    act(() => {
      if (result.current.state === 'error') result.current.retry();
    });

    await waitFor(() => expect(result.current.state).toBe('ready'));
  });

  it('opens an event already in cache with the current server data', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(users.ana);
    const { result, rerender } = renderHook(({ id }) => useEventEditing(id), {
      initialProps: { id: events.sundayMass as string },
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.state).toBe('ready'));
    rerender({ id: events.rehearsal });
    await waitFor(() => expect(ready(result.current).event.id).toBe(events.rehearsal));
    await mock.client.events.update(events.sundayMass, changes, 1);

    rerender({ id: events.sundayMass });

    await waitFor(() => expect(ready(result.current).event.version).toBe(2));
  });
});
