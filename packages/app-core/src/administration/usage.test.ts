import { MOCK_IDS } from '@missa/api-client/mock';
import { addDays } from '@missa/domain';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { usageCharts, usageRows, useUsage } from './usage';

const week = {
  startsOn: '2026-12-21',
  signUps: 2,
  firstEvents: 1,
  eventsCreated: 3,
  setlistsPublished: 4,
  activeMinistries: 5,
  invitationsCreated: 6,
  ministryEntries: 7,
};

describe('usageRows', () => {
  it('names the current week and the others by their monday', () => {
    const rows = usageRows([week, { ...week, startsOn: '2026-12-14' }]);

    expect(rows.map(({ startsOn, current, monday }) => [startsOn, current, monday])).toEqual([
      ['2026-12-21', true, '21/12'],
      ['2026-12-14', false, '14/12'],
    ]);
  });

  it('puts first what tells if the ministries came back', () => {
    const [row] = usageRows([week]);

    expect(row?.counts).toEqual([
      { metric: 'activeMinistries', count: 5 },
      { metric: 'setlistsPublished', count: 4 },
      { metric: 'eventsCreated', count: 3 },
      { metric: 'signUps', count: 2 },
      { metric: 'firstEvents', count: 1 },
      { metric: 'invitationsCreated', count: 6 },
      { metric: 'ministryEntries', count: 7 },
    ]);
  });

  it('keeps apart what was not recorded from what did not happen', () => {
    const [row] = usageRows([{ ...week, ministryEntries: null }]);

    expect(row?.counts.at(-1)).toEqual({ metric: 'ministryEntries', count: null });
  });
});

describe('useUsage', () => {
  it('brings the report to who administers the platform', async () => {
    const { result } = await renderCoreHook(() => useUsage(), { userId: MOCK_IDS.users.carla });

    await waitFor(() => expect(result.current.data?.weeks).toHaveLength(12));
  });
});

describe('usageCharts', () => {
  /** Da semana atual para trás, como o servidor manda. */
  const weeksWith = (counts: Array<number | null>, metric: 'signUps' | 'ministryEntries') =>
    counts.map((count, index) => ({
      ...week,
      startsOn: addDays('2026-12-21', -7 * index),
      [metric]: count,
    }));
  const chartOf = (weeks: ReturnType<typeof weeksWith>, metric: string) => {
    const found = usageCharts(weeks)
      .flatMap(({ charts }) => charts)
      .find((chart) => chart.metric === metric);
    if (!found) throw new Error(`Gráfico ausente: ${metric}`);
    return found;
  };

  it('groups every count by the question it answers', () => {
    expect(
      usageCharts([week]).map(({ question, charts }) => [question, charts.map((c) => c.metric)]),
    ).toEqual([
      ['habit', ['activeMinistries', 'setlistsPublished', 'eventsCreated']],
      ['arrival', ['signUps', 'firstEvents']],
      ['teams', ['invitationsCreated', 'ministryEntries']],
    ]);
  });

  it('runs from the oldest week to the current one, each bar against the top of the axis', () => {
    const { bars, ticks } = chartOf(weeksWith([1, 4, 2], 'signUps'), 'signUps');

    expect(ticks).toEqual([0, 2, 4]);
    expect(
      bars.map(({ monday, count, share, current }) => [monday, count, share, current]),
    ).toEqual([
      ['07/12', 2, 0.5, false],
      ['14/12', 4, 1, false],
      ['21/12', 1, 0.25, true],
    ]);
  });

  it.each([
    [0, [0, 1]],
    [1, [0, 1]],
    [3, [0, 1, 2, 3]],
    [7, [0, 5, 10]],
    [34, [0, 20, 40]],
    [120, [0, 50, 100, 150]],
  ])('marks whole numbers on an axis that holds %i', (highest, ticks) => {
    expect(chartOf(weeksWith([highest], 'signUps'), 'signUps').ticks).toEqual(ticks);
  });

  it('compares the last four whole weeks with the four before, without the current one', () => {
    const { average } = chartOf(weeksWith([99, 4, 3, 2, 1, 2, 0, 0, 0, 50], 'signUps'), 'signUps');

    expect(average).toEqual({ recent: 2.5, previous: 0.5 });
  });

  it('does not compare with weeks that were not recorded or did not come', () => {
    const entries = weeksWith([1, 4, 3, 2, 1, 2, 0, null, null], 'ministryEntries');

    expect(chartOf(entries, 'ministryEntries').average).toEqual({ recent: 2.5, previous: null });
    expect(chartOf(weeksWith([1, 2], 'signUps'), 'signUps').average).toBeNull();
  });

  it('tells since when a count is recorded, and draws no bar before that', () => {
    const chart = chartOf(weeksWith([1, 0, null, null], 'ministryEntries'), 'ministryEntries');

    expect(chart.recordedSince).toBe('14/12');
    expect(chart.bars.map(({ share }) => share)).toEqual([null, null, 0, 1]);
    expect(chartOf(weeksWith([1, 2], 'signUps'), 'signUps').recordedSince).toBeNull();
  });
});
