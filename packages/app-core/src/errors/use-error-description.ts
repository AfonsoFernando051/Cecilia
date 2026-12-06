'use client';

import { useApiMode } from '../platform/services';
import { describeError, type ErrorDescription } from './describe-error';

/** Sem conexão e sem prometer nada: no modo real ainda não há downloads (DEM-021). */
export const OFFLINE_MESSAGE = 'Verifique a internet e tente de novo.';

export function useErrorDescription(error: unknown): ErrorDescription {
  const real = useApiMode() === 'real';
  const description = describeError(error);
  return real && description.kind === 'offline'
    ? { ...description, message: OFFLINE_MESSAGE }
    : description;
}
