import { describe, expect, it } from 'vitest';
import {
  canOpenOffline,
  downloadReducer,
  hasExpired,
  initialDownloadState,
  isUpdateAvailable,
  type DownloadState,
  type InstalledRevision,
} from './download-state';

const installed = (revision: number): InstalledRevision => ({
  revision,
  eventTitle: 'Missa das 10h',
  downloadedAt: '2026-12-01T12:00:00.000Z',
  validUntil: '2026-12-08T12:00:00.000Z',
  sizeBytes: 2048,
});

/** Um instante em que a cópia de `installed` ainda vale. */
const now = new Date('2026-12-05T09:00:00.000Z');

const ready = (revision: number, latestRevision = revision): DownloadState => ({
  status: 'ready',
  current: installed(revision),
  latestRevision,
});

describe('downloadReducer', () => {
  it('starts without a local copy', () => {
    expect(initialDownloadState).toEqual({ status: 'not_downloaded' });
    expect(canOpenOffline(initialDownloadState, now)).toBe(false);
  });

  it('goes through downloading to ready', () => {
    const downloading = downloadReducer(initialDownloadState, { type: 'start' });
    const halfway = downloadReducer(downloading, { type: 'progress', progress: 0.5 });
    const done = downloadReducer(halfway, { type: 'succeeded', installed: installed(1) });

    expect(halfway).toEqual({ status: 'downloading', progress: 0.5, current: null });
    expect(done).toEqual(ready(1));
    expect(canOpenOffline(done, now)).toBe(true);
  });

  it('clamps progress between 0 and 1', () => {
    const downloading = downloadReducer(initialDownloadState, { type: 'start' });

    expect(downloadReducer(downloading, { type: 'progress', progress: 3 })).toMatchObject({
      progress: 1,
    });
    expect(downloadReducer(downloading, { type: 'progress', progress: -1 })).toMatchObject({
      progress: 0,
    });
  });

  it('detects a newer remote revision', () => {
    const state = downloadReducer(ready(1), { type: 'remote-revision', revision: 2 });

    expect(state).toEqual(ready(1, 2));
    expect(isUpdateAvailable(state)).toBe(true);
  });

  it('ignores older or equal remote revisions', () => {
    expect(
      isUpdateAvailable(downloadReducer(ready(2), { type: 'remote-revision', revision: 2 })),
    ).toBe(false);
  });

  it('keeps the previous copy readable while updating and after a failed update', () => {
    const updating = downloadReducer(ready(1, 2), { type: 'start' });
    const failed = downloadReducer(updating, { type: 'failed', reason: 'network' });

    expect(updating).toMatchObject({ status: 'downloading', current: installed(1) });
    expect(failed).toEqual({ status: 'failed', reason: 'network', current: installed(1) });
    expect(canOpenOffline(failed, now)).toBe(true);
  });

  it('invalidates the local copy when access is revoked', () => {
    const state = downloadReducer(ready(1), { type: 'failed', reason: 'access_revoked' });

    expect(state).toEqual({ status: 'failed', reason: 'access_revoked', current: null });
    expect(canOpenOffline(state, now)).toBe(false);
  });

  it('invalidates the local copy when the server withdrew one of its songs (BR12)', () => {
    const state = downloadReducer(ready(1), { type: 'failed', reason: 'content_withdrawn' });

    expect(state).toEqual({ status: 'failed', reason: 'content_withdrawn', current: null });
    expect(canOpenOffline(state, now)).toBe(false);
  });

  describe('validity (DEM-006, BR12)', () => {
    const at = (iso: string) => new Date(iso);

    it('opens a copy until the last instant of its validity', () => {
      expect(canOpenOffline(ready(1), at('2026-12-08T12:00:00.000Z'))).toBe(true);
      expect(hasExpired(ready(1), at('2026-12-08T12:00:00.000Z'))).toBe(false);
    });

    it('blocks a copy after its validity, until it is renewed', () => {
      const late = at('2026-12-08T12:00:00.001Z');

      expect(canOpenOffline(ready(1), late)).toBe(false);
      expect(hasExpired(ready(1), late)).toBe(true);
    });

    it('blocks the previous copy that expired while an update is running or has failed', () => {
      const late = at('2026-12-09T12:00:00.000Z');
      const updating = downloadReducer(ready(1, 2), { type: 'start' });
      const failed = downloadReducer(updating, { type: 'failed', reason: 'network' });

      expect(canOpenOffline(updating, late)).toBe(false);
      expect(canOpenOffline(failed, late)).toBe(false);
      expect(hasExpired(failed, late)).toBe(true);
    });

    it('blocks a copy whose validity cannot be read, instead of keeping it open', () => {
      const unreadable: DownloadState = {
        status: 'ready',
        current: { ...installed(1), validUntil: 'amanhã' },
        latestRevision: 1,
      };

      expect(canOpenOffline(unreadable, now)).toBe(false);
      expect(hasExpired(unreadable, now)).toBe(true);
    });

    it('has nothing expired when there is no copy', () => {
      expect(hasExpired(initialDownloadState, now)).toBe(false);
      expect(
        hasExpired(downloadReducer(ready(1), { type: 'failed', reason: 'access_revoked' }), now),
      ).toBe(false);
    });
  });

  it('removes the local copy', () => {
    expect(downloadReducer(ready(1), { type: 'removed' })).toEqual(initialDownloadState);
  });

  it('ignores events that do not apply to the current state', () => {
    expect(downloadReducer(initialDownloadState, { type: 'progress', progress: 0.3 })).toBe(
      initialDownloadState,
    );
    expect(downloadReducer(initialDownloadState, { type: 'remote-revision', revision: 4 })).toBe(
      initialDownloadState,
    );
  });
});
