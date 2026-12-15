import type { MinistryEvent } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { weekendMass } from '../test/weekend-mass';
import { useAddEventDate } from './use-add-event-date';
import { useEventDates } from './use-event-dates';

async function open(overrides: Parameters<typeof weekendMass>[1] = {}) {
  const dates: MinistryEvent[] = [];
  const view = await renderCoreHook(
    () => ({
      event: useEventDates(dates[0] as MinistryEvent),
      form: useAddEventDate(dates[0] as MinistryEvent),
    }),
    {
      setup: async (mock) => {
        dates.push(...(await weekendMass(mock, overrides)));
      },
    },
  );
  await waitFor(() => expect(view.result.current.event.dates).toHaveLength(2));
  return view;
}

describe('useAddEventDate', () => {
  it('starts with the times of the event and adds the date chosen, in its time zone', async () => {
    const { result } = await open();
    expect(result.current.form.values).toEqual({
      date: '',
      time: '19:00',
      endDate: '',
      endTime: '',
    });

    act(() => result.current.form.change('date', '2027-12-18'));
    const added = await act(() => result.current.form.submit());

    expect(added).toMatchObject({ startsAt: '2027-12-18T22:00:00.000Z', endDate: null });
    await waitFor(() => expect(result.current.event.dates).toHaveLength(3));
    expect(result.current.form.added).toBe(true);
    // Pronto para mais uma.
    expect(result.current.form.values.date).toBe('');
  });

  it('asks for the date before calling the server', async () => {
    const { result, mock } = await open();
    mock.controls.set({ failNext: 'server' });

    const added = await act(() => result.current.form.submit());

    expect(added).toBeNull();
    expect(result.current.form.errors).toEqual({ date: 'Informe a data.' });
    expect(result.current.form.failure).toBeNull();
  });

  it('asks for the end of a retreat date and sends it', async () => {
    const { result } = await open({
      type: 'retreat',
      endDate: '2026-12-20',
      endTime: '16:00',
      otherDates: [{ startsAt: '2027-03-12T22:00:00.000Z', endDate: '2027-03-14', endTime: null }],
    });
    expect(result.current.form.values.endTime).toBe('16:00');

    act(() => result.current.form.change('date', '2027-07-09'));
    await act(() => result.current.form.submit());
    expect(result.current.form.errors).toEqual({ endDate: 'Informe a data de término.' });

    act(() => result.current.form.change('endDate', '2027-07-11'));
    const added = await act(() => result.current.form.submit());
    expect(added).toMatchObject({ endDate: '2027-07-11', endTime: '16:00' });
  });

  it('keeps what was typed when the server refuses, and forgets it on reset', async () => {
    const { result } = await open();
    act(() => result.current.form.change('date', '2026-12-20'));
    act(() => result.current.form.change('time', '10:00'));

    expect(await act(() => result.current.form.submit())).toBeNull();

    await waitFor(() =>
      expect(result.current.form.failure).toMatchObject({ message: 'duplicate-event-date' }),
    );
    expect(result.current.form.pending).toBe(false);
    expect(result.current.form.added).toBe(false);
    expect(result.current.form.values.date).toBe('2026-12-20');

    act(() => result.current.form.reset());
    await waitFor(() => expect(result.current.form.failure).toBeNull());
    expect(result.current.form.values).toMatchObject({ date: '', time: '19:00' });
  });
});
