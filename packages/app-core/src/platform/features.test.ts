import { describe, expect, it } from 'vitest';
import { realServices } from '../test/real-services';
import { renderCoreHook } from '../test/render-core-hook';
import { useFeatures } from './features';

describe('useFeatures', () => {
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

  it('has only ministries and events in real mode, until the others are connected', async () => {
    const { result } = await renderCoreHook(useFeatures, {
      userId: null,
      services: realServices({ me: async () => null }).services,
    });

    expect(result.current).toEqual({
      catalog: false,
      setlists: false,
      liturgy: false,
      downloads: false,
      plans: false,
      moderation: false,
    });
  });
});
