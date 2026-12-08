'use client';

import { useApiMode, useMessages } from '../platform/services';
import { describeError, type ErrorDescription } from './describe-error';

/** No modo real ainda não há downloads: não prometer o que não existe (DEM-021). */
export function useErrorDescription(error: unknown): ErrorDescription {
  const t = useMessages();
  const real = useApiMode() === 'real';
  const description = describeError(error, t);
  return real && description.kind === 'offline'
    ? { ...description, message: t.errors.offlineWithoutDownloads }
    : description;
}
