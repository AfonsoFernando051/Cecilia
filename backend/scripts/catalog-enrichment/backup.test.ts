import { expect, it, vi } from 'vitest';
import { backupBeforeApply } from './backup';
it('blocks every write when pg_dump fails and verifies the archive before allowing writes', () => {
  const dump = vi.fn(() => false),
    verify = vi.fn(() => true);
  expect(() => backupBeforeApply(dump, verify)).toThrow();
  expect(verify).not.toHaveBeenCalled();
  expect(() =>
    backupBeforeApply(
      () => true,
      () => false,
    ),
  ).toThrow();
  expect(() => backupBeforeApply(() => true, verify)).not.toThrow();
});
