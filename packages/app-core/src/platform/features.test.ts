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

    expect(result.current).toMatchObject({ downloads: true, liturgy: false, plans: false });
  });

  it('has every area in the demonstration', async () => {
    const { result } = await renderCoreHook(useFeatures);

    expect(result.current).toEqual({
      catalog: true,
      setlists: true,
      liturgy: true,
      downloads: true,
      plans: true,
      moderation: true,
    });
  });

  it('has the catalog, the setlists and the moderation in real mode, until the others are connected', async () => {
    const { result } = await renderCoreHook(useFeatures, {
      userId: null,
      services: realServices({ me: async () => null }).services,
    });

    expect(result.current).toEqual({
      catalog: true,
      setlists: true,
      liturgy: false,
      downloads: false,
      plans: false,
      moderation: true,
    });
  });
});
