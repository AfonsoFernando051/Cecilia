import type { Messages } from '@missa/i18n';
import type { DownloadFailure } from '@missa/sync';

export const describeDownloadFailure = (reason: DownloadFailure, t: Messages): string =>
  t.downloads.failures[reason];
