import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { newEventValues } from './event-draft';
import { useEventSubmission } from './use-event-submission';
import { useLocationSuggestions } from './use-location-suggestions';

const { ministries } = MOCK_IDS;
const names = (found: { suggestions: readonly { name: string }[] }) =>
  found.suggestions.map((location) => location.name);

const field = (text: string, ministryId: string = ministries.parish, enabled = true) => ({
  ministryId,
  text,
  enabled,
});

describe('useLocationSuggestions', () => {
  it('suggests the places of the ministry for what is typed, ignoring accents', async () => {
    const { result } = await renderCoreHook(() => useLocationSuggestions(field('salao')));

    await waitFor(() => expect(names(result.current)).toEqual(['Salão paroquial (fictício)']));
    expect(result.current.failed).toBe(false);
  });

  it('does not offer the text that is already in the field', async () => {
    const { result } = await renderCoreHook(() => ({
      exact: useLocationSuggestions(field('Salão paroquial (fictício)')),
      typed: useLocationSuggestions(field('salão paroquial (fictício)')),
    }));

    await waitFor(() => expect(result.current.typed.suggestions).toHaveLength(1));
    expect(result.current.exact.suggestions).toEqual([]);
  });

  it('does not ask while the list is closed', async () => {
    const { result } = await renderCoreHook(() =>
      useLocationSuggestions(field('', ministries.parish, false)),
    );

    await act(() => Promise.resolve());

    expect(result.current.suggestions).toEqual([]);
  });

  it('never shows the places of one ministry while loading another', async () => {
    let ministryId: string = ministries.parish;
    const { result, rerender, mock } = await renderCoreHook(() =>
      useLocationSuggestions(field('', ministryId)),
    );
    await waitFor(() => expect(result.current.suggestions.length).toBeGreaterThan(0));
    mock.controls.set({ latencyMs: 50 });

    ministryId = ministries.youth;
    rerender();

    expect(result.current.suggestions).toEqual([]);
  });

  it('says when the suggestions could not be loaded', async () => {
    const { result } = await renderCoreHook(() => useLocationSuggestions(field('')), {
      offline: true,
    });

    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.suggestions).toEqual([]);
  });

  it('announces how many places were suggested, in the singular or the plural', async () => {
    const { result } = await renderCoreHook(() => ({
      one: useLocationSuggestions(field('salao')),
      many: useLocationSuggestions(field('')),
      none: useLocationSuggestions(field('inexistente')),
    }));

    await waitFor(() => expect(result.current.one.announcement).toBe('1 local sugerido'));
    await waitFor(() => expect(result.current.many.announcement).toMatch(/^\d+ locais sugeridos$/));
    expect(result.current.none.announcement).toBe('');
  });

  it('includes a new place right after the event is saved', async () => {
    const { result } = await renderCoreHook(() => ({
      places: useLocationSuggestions(field('santa')),
      form: useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    }));
    await waitFor(() => expect(result.current.places.suggestions).toEqual([]));

    await act(() =>
      result.current.form.submit({
        ...newEventValues('2026-12-20'),
        title: 'Missa',
        location: 'Capela Santa Luzia',
      }),
    );

    await waitFor(() => expect(names(result.current.places)).toEqual(['Capela Santa Luzia']));
  });
});
