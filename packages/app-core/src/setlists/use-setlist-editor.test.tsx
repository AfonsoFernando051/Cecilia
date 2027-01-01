import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWrapper } from '../test/wrapper';
import { useSetlistEditor } from './use-setlist-editor';

describe('useSetlistEditor', () => {
  async function editWhileAnotherEditorSaves() {
    const eventId = MOCK_IDS.events.sundayMass;
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    const api = mock.client.setlists;
    const initial = await api.get(eventId);
    const { result } = renderHook(() => useSetlistEditor(eventId), {
      wrapper: renderWrapper(mock),
    });
    await waitFor(() => expect(result.current.server?.draftVersion).toBe(initial.draftVersion));

    act(() => result.current.dispatch({ type: 'remove', itemKey: 'sm-1' }));
    const localDraft = result.current.draft;
    const remoteDraft = { items: initial.draft.items.filter((item) => item.itemKey !== 'sm-2') };
    const remote = await api.saveDraft(eventId, remoteDraft, initial.draftVersion);
    await act(async () => {
      await result.current.query.refetch();
    });
    await waitFor(() => expect(result.current.server?.draftVersion).toBe(remote.draftVersion));
    return { result, api, eventId, remote, localDraft };
  }

  it.each(['draft', 'published'] as const)(
    'copies a %s setlist into a new editable draft with independent item keys',
    async (sourceKind) => {
      const mock = createMockApiClient({ latencyMs: 0 });
      await mock.controls.signInAs(MOCK_IDS.users.ana);
      const api = mock.client;
      const sourceId =
        sourceKind === 'draft' ? MOCK_IDS.events.nextSundayMass : MOCK_IDS.events.sundayMass;
      const source = await api.setlists.get(sourceId);
      const { ministryId, type, timezone, location } = await api.events.get(sourceId);
      const target = await api.events.create({
        ministryId,
        type,
        timezone,
        location,
        title: 'Missa de teste',
        startsAt: '2027-01-10T14:00:00.000Z',
        endDate: null,
        endTime: null,
      });
      const { result } = renderHook(() => useSetlistEditor(target.id), {
        wrapper: renderWrapper(mock),
      });
      await waitFor(() => expect(result.current.server?.canEdit).toBe(true));

      await act(() => result.current.reuseFrom(sourceId, type));

      const original = source.published?.items ?? source.draft.items;
      expect(original.length).toBeGreaterThan(0);
      const copied = result.current.draft.items;
      const arrangement = ({ itemKey: _itemKey, ...item }: (typeof copied)[number]) => item;
      expect(copied.map(arrangement)).toEqual(original.map(arrangement));
      expect(copied.map((item) => item.itemKey)).not.toEqual(original.map((item) => item.itemKey));
      expect(result.current.isDirty).toBe(true);
      expect((await api.setlists.get(target.id)).draft.items).toEqual([]);
      await act(() => result.current.save());
      expect(await api.setlists.get(target.id)).toMatchObject({
        draft: { items: copied },
        published: null,
      });
      expect(await api.setlists.get(sourceId)).toEqual(source);

      await act(() => result.current.reuseFrom(sourceId, type));
      expect(result.current.draft.items).toEqual(copied);
      expect(result.current.isDirty).toBe(false);
    },
  );

  it.each(['save', 'publish'] as const)(
    'keeps a conflicting edit on %s after refresh',
    async (action) => {
      const { result, api, eventId, remote, localDraft } = await editWhileAnotherEditorSaves();
      await act(() =>
        action === 'save' ? result.current.save() : result.current.publish('attempt'),
      );

      expect(result.current.failure).toMatchObject({ kind: 'conflict', message: 'stale-draft' });
      expect(result.current.isDirty).toBe(true);
      expect(result.current.draft).toEqual(localDraft);
      expect(await api.get(eventId)).toEqual(remote);
    },
  );

  it('starts the next edit from the refreshed version after discarding', async () => {
    const { result, api, eventId, remote } = await editWhileAnotherEditorSaves();
    await act(() => result.current.discard());
    expect(result.current.draft).toEqual(remote.draft);
    act(() => result.current.dispatch({ type: 'remove', itemKey: 'sm-1' }));
    const nextDraft = result.current.draft;
    await act(() => result.current.save());

    expect(result.current.notice).toBe('saved');
    expect(await api.get(eventId)).toMatchObject({
      draft: nextDraft,
      draftVersion: remote.draftVersion + 1,
    });
  });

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

  describe('moments without songs (BR75)', () => {
    const wedding = {
      ministryId: MOCK_IDS.ministries.parish,
      type: 'wedding',
      title: 'Casamento de exemplo',
      startsAt: '2027-01-09T22:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Igreja (fictícia)',
    } as const;

    async function openWedding(moments: readonly string[]) {
      const mock = createMockApiClient({ latencyMs: 0 });
      await mock.controls.signInAs(MOCK_IDS.users.ana);
      const source = await mock.client.events.create(wedding);
      await mock.client.setlists.saveDraft(source.id, { items: [], moments }, 1);
      const target = await mock.client.events.create(wedding);
      const open = (eventId: string) =>
        renderHook(() => useSetlistEditor(eventId), { wrapper: renderWrapper(mock) });
      return { source, target, open };
    }

    it('starts from the moments of a template, still to be saved (BR74)', async () => {
      const { target, open } = await openWedding([]);
      const { result } = open(target.id);
      await waitFor(() => expect(result.current.server?.canEdit).toBe(true));

      act(() =>
        result.current.applyTemplate(
          { type: 'wedding', moments: ['Momento um', 'Momento dois'] },
          'wedding',
        ),
      );

      expect(result.current.draft.moments).toEqual(['Momento um', 'Momento dois']);
      expect(result.current.isDirty).toBe(true);
      expect(result.current.notice).toBe('template-applied');
    });

    it('does not offer to copy another setlist over them', async () => {
      const { source, open } = await openWedding(['Momento um']);
      const { result } = open(source.id);
      await waitFor(() => expect(result.current.server?.canEdit).toBe(true));

      expect(result.current.canReuse).toBe(false);
    });

    it('copies the moments of a draft that has no songs yet', async () => {
      const { source, target, open } = await openWedding(['Momento um', 'Momento dois']);
      const { result } = open(target.id);
      await waitFor(() => expect(result.current.canReuse).toBe(true));

      await act(() => result.current.reuseFrom(source.id, 'wedding'));

      expect(result.current.failure).toBeNull();
      expect(result.current.draft.moments).toEqual(['Momento um', 'Momento dois']);
      expect(result.current.isDirty).toBe(true);
    });
  });

  describe('a rehearsal with moments (BR76)', () => {
    const rehearsal = {
      ministryId: MOCK_IDS.ministries.parish,
      type: 'rehearsal',
      title: 'Ensaio de exemplo',
      startsAt: '2027-01-07T22:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Salão (fictício)',
    } as const;
    const draft = {
      momentsType: 'wedding',
      moments: ['Entrada', 'Alianças'],
      items: [
        {
          itemKey: 'a',
          songId: MOCK_IDS.songs.morningLight,
          songVersionId: '',
          moment: null,
          momentName: 'Entrada',
          eventKey: 'G',
        },
      ],
    } as const;

    async function openRehearsals({ published = false } = {}) {
      const mock = createMockApiClient({ latencyMs: 0 });
      await mock.controls.signInAs(MOCK_IDS.users.ana);
      const { latest } = await mock.client.songs.get(MOCK_IDS.songs.morningLight);
      const items = draft.items.map((item) => ({
        ...item,
        songVersionId: latest.id,
        eventKey: latest.originalKey,
      }));
      const source = await mock.client.events.create(rehearsal);
      await mock.client.setlists.saveDraft(source.id, { ...draft, items }, 1);
      if (published) await mock.client.setlists.publish(source.id, 'key');
      const target = await mock.client.events.create(rehearsal);
      const view = renderHook(() => useSetlistEditor(target.id), { wrapper: renderWrapper(mock) });
      await waitFor(() => expect(view.result.current.canReuse).toBe(true));
      return { mock, source, ...view };
    }

    it('takes the kind of moments from the template and publishes it', async () => {
      const { result } = await openRehearsals();

      act(() => result.current.applyTemplate({ type: 'mass', moments: ['final'] }, 'rehearsal'));

      expect(result.current.draft).toMatchObject({ momentsType: 'mass', moments: ['final'] });
    });

    it.each([[false], [true]])(
      'copies it from another rehearsal (published: %s)',
      async (published) => {
        const { result, source } = await openRehearsals({ published });

        await act(() => result.current.reuseFrom(source.id, 'rehearsal'));

        expect(result.current.draft.momentsType).toBe('wedding');
        expect(result.current.draft.items[0]?.momentName).toBe('Entrada');
        await act(() => result.current.save());
        expect(result.current.failure).toBeNull();
      },
    );

    it('copies it from a shared link', async () => {
      const { result, mock, source } = await openRehearsals({ published: true });
      const { code } = await mock.client.sharing.create(source.id);

      await act(() => result.current.reuseFromShared(code, 'rehearsal'));

      expect(result.current.draft.momentsType).toBe('wedding');
      await act(() => result.current.save());
      expect(result.current.failure).toBeNull();
    });
  });
});
