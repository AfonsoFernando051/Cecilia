export interface InstalledRevision {
  readonly revision: number;
  readonly downloadedAt: string;
  readonly sizeBytes: number;
}

export type DownloadFailure = 'network' | 'integrity' | 'storage' | 'access_revoked';

/**
 * Estado do download de um repertório (RF20–RF22). `current` é a última cópia válida,
 * preservada durante atualizações e após falhas (ADR-004).
 */
export type DownloadState =
  | { readonly status: 'not_downloaded' }
  | {
      readonly status: 'downloading';
      readonly progress: number;
      readonly current: InstalledRevision | null;
    }
  | {
      readonly status: 'ready';
      readonly current: InstalledRevision;
      readonly latestRevision: number;
    }
  | {
      readonly status: 'failed';
      readonly reason: DownloadFailure;
      readonly current: InstalledRevision | null;
    };

export type DownloadEvent =
  | { readonly type: 'start' }
  | { readonly type: 'progress'; readonly progress: number }
  | { readonly type: 'succeeded'; readonly installed: InstalledRevision }
  | { readonly type: 'failed'; readonly reason: DownloadFailure }
  | { readonly type: 'remote-revision'; readonly revision: number }
  | { readonly type: 'removed' };

export const initialDownloadState: DownloadState = { status: 'not_downloaded' };

const currentCopy = (state: DownloadState): InstalledRevision | null =>
  state.status === 'not_downloaded' ? null : state.current;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function downloadReducer(state: DownloadState, event: DownloadEvent): DownloadState {
  switch (event.type) {
    case 'start':
      return { status: 'downloading', progress: 0, current: currentCopy(state) };
    case 'progress':
      return state.status === 'downloading' ? { ...state, progress: clamp(event.progress) } : state;
    case 'succeeded':
      return {
        status: 'ready',
        current: event.installed,
        latestRevision: event.installed.revision,
      };
    case 'failed':
      return {
        status: 'failed',
        reason: event.reason,
        // Revogação invalida a cópia local na reconexão (BR12).
        current: event.reason === 'access_revoked' ? null : currentCopy(state),
      };
    case 'remote-revision':
      return state.status === 'ready' && event.revision > state.latestRevision
        ? { ...state, latestRevision: event.revision }
        : state;
    case 'removed':
      return initialDownloadState;
  }
}

export const canOpenOffline = (state: DownloadState): boolean => currentCopy(state) !== null;

export const isUpdateAvailable = (state: DownloadState): boolean =>
  state.status === 'ready' && state.latestRevision > state.current.revision;
