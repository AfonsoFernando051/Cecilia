import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWrapper } from '../test/wrapper';
import { useApplyEventSetlist } from './use-apply-event-setlist';
import { useSetlistEditor } from './use-setlist-editor';

const { events } = MOCK_IDS;

async function duplicated(sourceId: string) {
  const mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(MOCK_IDS.users.ana);
  const { ministryId, type, timezone, location } = await mock.client.events.get(sourceId);
  const create = (title: string) =>
    mock.client.events.create({
      ministryId,
      type,
      timezone,
      location,
      title,
      startsAt: '2027-01-10T14:00:00.000Z',
      endDate: null,
      endTime: null,
    });
  const open = (targetId: string, from: string | undefined) =>
    renderHook(
      () => {
        const editor = useSetlistEditor(targetId);
        useApplyEventSetlist(editor, type, from);
        return editor;
      },
      { wrapper: renderWrapper(mock) },
    );
  return { mock, create, open };
}

describe('useApplyEventSetlist (BR61)', () => {
  it('copies the setlist of the duplicated event once, as a local edit', async () => {
    const { mock, create, open } = await duplicated(events.sundayMass);
    const target = await create('Cópia');
    const source = await mock.client.setlists.get(events.sundayMass);

    const { result } = open(target.id, events.sundayMass);

    await waitFor(() => expect(result.current.notice).toBe('reused'));
    expect(result.current.isDirty).toBe(true);
    expect(result.current.draft.items.map(({ songId }) => songId)).toEqual(
      source.published?.items.map(({ songId }) => songId),
    );
    expect((await mock.client.setlists.get(target.id)).draft.items).toEqual([]);
  });

  it('leaves the setlist empty, without an error, when the original has no songs', async () => {
    const { mock, create, open } = await duplicated(events.sundayMass);
    const empty = await create('Sem músicas');
    const target = await create('Cópia');
    const read = vi.spyOn(mock.client.setlists, 'get');

    const { result } = open(target.id, empty.id);

    await waitFor(() => expect(read).toHaveBeenCalledWith(empty.id));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.failure).toBeNull();
    expect(result.current.isDirty).toBe(false);
  });

  it('does nothing in an event that is not a duplicate', async () => {
    const { create, open } = await duplicated(events.sundayMass);
    const target = await create('Novo');

    const { result } = open(target.id, undefined);

    await waitFor(() => expect(result.current.canReuse).toBe(true));
    expect(result.current.draft.items).toEqual([]);
  });

  it('gives the mass what the rehearsal prepared, in its moments (BR77)', async () => {
    const { mock, create, open } = await duplicated(events.sundayMass);
    const { published } = await mock.client.setlists.get(events.sundayMass);
    const rehearsal = await mock.client.events.create({
      ...(await mock.client.events.get(events.sundayMass)),
      type: 'rehearsal',
    });
    await mock.client.setlists.saveDraft(
      rehearsal.id,
      { momentsType: 'mass', moments: ['entrance', 'final'], items: published?.items ?? [] },
      1,
    );
    const target = await create('Missa do ensaio');

    const { result } = open(target.id, rehearsal.id);

    await waitFor(() => expect(result.current.notice).toBe('reused'));
    expect(result.current.draft.momentsType).toBeUndefined();
    await act(() => result.current.save());
    expect(result.current.failure).toBeNull();
    const saved = (await mock.client.setlists.get(target.id)).draft.items;
    expect(saved.map(({ moment }) => moment).sort()).toEqual(
      published?.items.map(({ moment }) => moment).sort(),
    );
    expect((await mock.client.setlists.get(rehearsal.id)).draft.momentsType).toBe('mass');
  });
});
