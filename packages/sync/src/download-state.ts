import type { OfflineKind } from './manifest';

export interface InstalledRevision {
  readonly revision: number;
  /** Título do evento, para listar a cópia sem consultar o servidor. */
  readonly eventTitle: string;
  readonly downloadedAt: string;
  /** Até quando a cópia pode ser aberta (ISO 8601, UTC), como o servidor informou (DEM-006). */
  readonly validUntil: string;
  readonly sizeBytes: number;
  /** Playlist ou evento; a cópia de um evento não traz `kind` (BR34). */
  readonly kind?: OfflineKind;
}

/**
 * `access_revoked` e `content_withdrawn` tiram o direito de guardar a cópia: ela deixa de
 * existir no aparelho. As demais preservam a última cópia válida (ADR-004).
 */
export type DownloadFailure =
  'network' | 'integrity' | 'storage' | 'access_revoked' | 'content_withdrawn';

/** Falhas em que a cópia local deve ser apagada, em vez de preservada (BR12). */
export const invalidatesCopy = (reason: DownloadFailure): boolean =>
  reason === 'access_revoked' || reason === 'content_withdrawn';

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
        // Revogação e retirada invalidam a cópia local na reconexão (BR12).
        current: invalidatesCopy(event.reason) ? null : currentCopy(state),
      };
    case 'remote-revision':
      return state.status === 'ready' && event.revision > state.latestRevision
        ? { ...state, latestRevision: event.revision }
        : state;
    case 'removed':
      return initialDownloadState;
  }
}

/** Vale até o último instante de `validUntil`; uma data ilegível não vale (falha fechada). */
export const isValidAt = (validUntil: string, now: Date): boolean =>
  now.getTime() <= Date.parse(validUntil);

/** Há cópia local e ela ainda vale: depois do prazo, só revalidando (BR12). */
export function canOpenOffline(state: DownloadState, now: Date): boolean {
  const copy = currentCopy(state);
  return copy !== null && isValidAt(copy.validUntil, now);
}

/** Há cópia local, mas o prazo dela passou: precisa ser renovada com conexão. */
export function hasExpired(state: DownloadState, now: Date): boolean {
  const copy = currentCopy(state);
  return copy !== null && !isValidAt(copy.validUntil, now);
}

export const isUpdateAvailable = (state: DownloadState): boolean =>
  state.status === 'ready' && state.latestRevision > state.current.revision;
