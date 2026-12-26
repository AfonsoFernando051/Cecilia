import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSetlistPublication, type SetlistPublication } from './use-setlist-publication';
import { useEvent } from '../events/queries';

const publicationOf = (eventId: string) =>
  renderCoreHook(() => useSetlistPublication(useEvent(eventId).data ?? null));

describe('useSetlistPublication', () => {
  it('waits for nothing without an event', async () => {
    const { result } = await renderCoreHook(() => useSetlistPublication(null));

    expect(result.current).toEqual({ published: false, loading: false });
  });

  it('says the setlist is published once it is read', async () => {
    const { result } = await publicationOf(MOCK_IDS.events.sundayMass);

    await waitFor(() => expect(result.current).toEqual({ published: true, loading: false }));
  });

  it('says there is none for an event without a published setlist', async () => {
    const seen: SetlistPublication[] = [];
    const { result } = await renderCoreHook(() => {
      const publication = useSetlistPublication(useEvent(MOCK_IDS.events.rehearsal).data ?? null);
      seen.push(publication);
      return publication;
    });

    await waitFor(() => expect(seen.some(({ loading }) => loading)).toBe(true));
    await waitFor(() => expect(result.current).toEqual({ published: false, loading: false }));
  });

  it('stops waiting when the setlist cannot be read', async () => {
    const { result } = await renderCoreHook(
      () => {
        const event = useEvent(MOCK_IDS.events.sundayMass).data ?? null;
        return { event, ...useSetlistPublication(event) };
      },
      {
        setup: ({ client }) =>
          void (client.setlists.get = () => Promise.reject(new ApiError('server'))),
      },
    );

    await waitFor(() => expect(result.current.event).not.toBeNull());
    await waitFor(() => expect(result.current).toMatchObject({ published: false, loading: false }));
  });
});
