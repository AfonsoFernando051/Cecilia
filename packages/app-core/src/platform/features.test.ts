import { createInMemoryOfflineStore } from '@missa/sync';
import { describe, expect, it } from 'vitest';
import { realServices } from '../test/real-services';
import { renderCoreHook } from '../test/render-core-hook';
import { useFeatures } from './features';

describe('useFeatures', () => {
  it('has downloads in real mode only where the platform keeps the copies on the device', async () => {
    const { result } = await renderCoreHook(useFeatures, {
      userId: null,
      services: {
        ...realServices({ me: async () => null }).services,
        openOfflineStore: () => createInMemoryOfflineStore(),
      },
    });

    expect(result.current).toMatchObject({ downloads: true, liturgy: true });
  });

  it('has every area in the demonstration', async () => {
    const { result } = await renderCoreHook(useFeatures);

    expect(result.current).toEqual({
      catalog: true,
      setlists: true,
      liturgy: true,
      downloads: true,
      moderation: true,
    });
  });

  it('has every connected area in real mode, the calendar included', async () => {
    const { result } = await renderCoreHook(useFeatures, {
      userId: null,
      services: realServices({ me: async () => null }).services,
    });

    // O calendário é calculado (ADR-023).
    expect(result.current).toEqual({
      catalog: true,
      setlists: true,
      liturgy: true,
      downloads: false,
      moderation: true,
    });
  });
});
