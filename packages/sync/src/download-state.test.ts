import { describe, expect, it } from 'vitest';
import {
  canOpenOffline,
  downloadReducer,
  initialDownloadState,
  isUpdateAvailable,
  type DownloadState,
  type InstalledRevision,
} from './download-state';

const installed = (revision: number): InstalledRevision => ({
  revision,
  downloadedAt: '2026-12-01T12:00:00.000Z',
  sizeBytes: 2048,
});

const ready = (revision: number, latestRevision = revision): DownloadState => ({
  status: 'ready',
  current: installed(revision),
  latestRevision,
});

describe('downloadReducer', () => {
  it('starts without a local copy', () => {
    expect(initialDownloadState).toEqual({ status: 'not_downloaded' });
    expect(canOpenOffline(initialDownloadState)).toBe(false);
  });

  it('goes through downloading to ready', () => {
    const downloading = downloadReducer(initialDownloadState, { type: 'start' });
    const halfway = downloadReducer(downloading, { type: 'progress', progress: 0.5 });
    const done = downloadReducer(halfway, { type: 'succeeded', installed: installed(1) });

    expect(halfway).toEqual({ status: 'downloading', progress: 0.5, current: null });
    expect(done).toEqual(ready(1));
    expect(canOpenOffline(done)).toBe(true);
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
    expect(canOpenOffline(failed)).toBe(true);
  });

  it('invalidates the local copy when access is revoked', () => {
    const state = downloadReducer(ready(1), { type: 'failed', reason: 'access_revoked' });

    expect(state).toEqual({ status: 'failed', reason: 'access_revoked', current: null });
    expect(canOpenOffline(state)).toBe(false);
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
