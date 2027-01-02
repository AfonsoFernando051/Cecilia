import { expect, it } from 'vitest';
import { canImportSongs } from './platform-access';

it.each([
  [{ isModerator: true, isAdmin: false }, true],
  [{ isModerator: false, isAdmin: true }, true],
  [{ isModerator: false, isAdmin: false }, false],
])('lets %o import songs: %s', (user, allowed) => {
  expect(canImportSongs(user)).toBe(allowed);
});
