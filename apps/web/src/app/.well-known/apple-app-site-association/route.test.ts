import { afterEach, describe, expect, it } from 'vitest';
import { GET } from './route';

const original = process.env.INVITATION_IOS_TEAM_ID;
afterEach(() => {
  process.env.INVITATION_IOS_TEAM_ID = original;
});

describe('apple-app-site-association', () => {
  it('lets the app open invitation and shared repertoire links (BR40)', async () => {
    process.env.INVITATION_IOS_TEAM_ID = 'ABCDE12345';

    const body = (await GET().json()) as {
      applinks: { details: { appIDs: string[]; components: { '/': string }[] }[] };
    };

    expect(body.applinks.details).toEqual([
      {
        appIDs: ['ABCDE12345.br.com.cecilia'],
        components: [{ '/': '/invite' }, { '/': '/event-invite' }, { '/': '/shared-setlist' }],
      },
    ]);
  });

  it('is absent without a valid team', () => {
    process.env.INVITATION_IOS_TEAM_ID = 'invalid';

    expect(GET().status).toBe(404);
  });
});
