import { describe, expect, it } from 'vitest';
import { createExclusive } from './exclusive';

describe('createExclusive', () => {
  it('runs one task at a time, in the order they were asked', async () => {
    const exclusive = createExclusive();
    const steps: string[] = [];
    let finishFirst: () => void = () => {};

    const first = exclusive(async () => {
      steps.push('first starts');
      await new Promise<void>((resolve) => (finishFirst = resolve));
      steps.push('first ends');
    });
    const second = exclusive(async () => {
      steps.push('second starts');
    });
    await Promise.resolve();
    expect(steps).toEqual(['first starts']);

    finishFirst();
    await Promise.all([first, second]);

    expect(steps).toEqual(['first starts', 'first ends', 'second starts']);
  });

  it('gives each caller its own result', async () => {
    const exclusive = createExclusive();

    expect(await exclusive(async () => 1)).toBe(1);
    expect(await exclusive(async () => 'dois')).toBe('dois');
  });

  it('does not let a failed task block the next, and still reports the failure to its caller', async () => {
    const exclusive = createExclusive();

    const failing = exclusive(async () => {
      throw new Error('disk full');
    });

    await expect(failing).rejects.toThrow('disk full');
    expect(await exclusive(async () => 'segue')).toBe('segue');
  });
});
