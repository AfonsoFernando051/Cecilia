import { describe, expect, it } from 'vitest';
import { officialProfiles } from './official-profiles';

describe('official profiles', () => {
  it('lists the Instagram profile and the Facebook page of Cecília', () => {
    expect(officialProfiles.map(({ brand, name, url }) => [brand, name, url])).toEqual([
      ['instagram', 'Instagram', 'https://www.instagram.com/appcecilia2027/'],
      ['facebook', 'Facebook', 'https://www.facebook.com/profile.php?id=61598331233967'],
    ]);
  });
});
