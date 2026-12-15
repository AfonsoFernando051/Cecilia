import { MOCK_IDS } from '@missa/api-client/mock';
import { seriesIdOf, type MinistryEvent } from '@missa/domain';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { weekendMass } from '../test/weekend-mass';
import { useSetlistReuseOptions } from './use-setlist-reuse-options';

const { events, ministries } = MOCK_IDS;

describe('useSetlistReuseOptions', () => {
  const optionsFor = async (setlistOf: 'weekend' | 'sundayMass') => {
    const dates: MinistryEvent[] = [];
    const view = await renderCoreHook(
      () => {
        const setlistId =
          setlistOf === 'weekend' ? seriesIdOf(dates[0] as MinistryEvent) : events.sundayMass;
        return useSetlistReuseOptions(ministries.parish, setlistId, 'mass');
      },
      {
        setup: async (mock) => {
          dates.push(...(await weekendMass(mock)));
        },
      },
    );
    await waitFor(() => expect(view.result.current.query.isSuccess).toBe(true));
    return { dates, options: view.result.current.options };
  };

  it('offers an event of several dates once, by its last date', async () => {
    const { dates, options } = await optionsFor('sundayMass');

    const weekend = options.filter(({ label }) => label.startsWith('Missa do 4º Domingo'));
    expect(weekend).toEqual([
      { id: dates[1]?.id, label: 'Missa do 4º Domingo · Domingo, 20 de dezembro' },
    ]);
  });

  it('does not offer the other dates of the event itself, which already share the setlist', async () => {
    const { options } = await optionsFor('weekend');

    expect(options.some(({ label }) => label.startsWith('Missa do 4º Domingo'))).toBe(false);
    expect(options.map(({ id }) => id)).toContain(events.sundayMass);
  });
});
