import { MOCK_IDS } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { usageRows, useUsage } from './usage';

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
