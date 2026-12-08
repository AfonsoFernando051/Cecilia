import { describe, expect, it } from 'vitest';
import { createMockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { events, users } = MOCK_IDS;
const YOUTUBE = 'https://youtu.be/abcDEF12_-3';

async function signedIn(userId: string = users.ana) {
  const mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(userId);
  const state = () => mock.client.setlists.get(events.sundayMass);
  const link = async (referenceUrl: string | null) => {
    const { draft, draftVersion } = await state();
    const items = draft.items.map((item, i) => (i === 0 ? { ...item, referenceUrl } : item));
    return mock.client.setlists.saveDraft(events.sundayMass, { items }, draftVersion);
  };
  return { mock, state, link };
}

describe('reference links in the simulated server', () => {
  it('reaches musicians only after the next publication', async () => {
    const { mock, state, link } = await signedIn();
    const packaged = async () =>
      (await mock.client.offline.manifest(events.sundayMass)).manifest.items[0]?.referenceUrl;

    await link(YOUTUBE);
    expect((await state()).published?.items[0]?.referenceUrl).toBeNull();
    expect(await packaged()).toBeNull();

    await mock.client.setlists.publish(events.sundayMass, 'publication-1');
    expect((await state()).published?.items[0]?.referenceUrl).toBe(YOUTUBE);
    expect(await packaged()).toBe(YOUTUBE);

    await link(null);
    expect(await packaged()).toBe(YOUTUBE);
  });

  it('refuses a link from another service', async () => {
    const { link } = await signedIn();

    await expect(link('https://example.test/video')).rejects.toMatchObject({
      kind: 'validation',
      message: 'invalid-reference',
    });
  });
});
