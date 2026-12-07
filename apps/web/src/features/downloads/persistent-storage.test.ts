import { describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './persistent-storage';

const storage = (persisted: boolean, grants: boolean) => ({
  persisted: vi.fn(async () => persisted),
  persist: vi.fn(async () => grants),
});

describe('requestPersistentStorage (ADR-021)', () => {
  it('does not ask again when the browser already protects the copies', async () => {
    const manager = storage(true, false);

    expect(await requestPersistentStorage(manager)).toBe('persistent');
    expect(manager.persist).not.toHaveBeenCalled();
  });

  it('asks the browser to protect the copies and reports a granted request', async () => {
    const manager = storage(false, true);

    expect(await requestPersistentStorage(manager)).toBe('persistent');
    expect(manager.persist).toHaveBeenCalledTimes(1);
  });

  it('reports when the browser refuses, because it may erase the copies to free space', async () => {
    expect(await requestPersistentStorage(storage(false, false))).toBe('not_persistent');
  });

  it('reports unknown where the browser has no such control', async () => {
    expect(await requestPersistentStorage(undefined)).toBe('unknown');
  });

  it('reports unknown, and does not throw, when the browser fails to answer', async () => {
    const failing = {
      persisted: vi.fn(async () => {
        throw new DOMException('denied', 'SecurityError');
      }),
      persist: vi.fn(async () => true),
    };

    expect(await requestPersistentStorage(failing)).toBe('unknown');
  });
});
