import { useCreateId } from '../platform/services';

/** Chave estável de um item do repertório, preservada entre revisões. */
export function useCreateItemKey(): () => string {
  const createId = useCreateId();
  return () => `item-${createId()}`;
}
