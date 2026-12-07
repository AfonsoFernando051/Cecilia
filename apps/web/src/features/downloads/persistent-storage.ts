export type StoragePersistence = 'persistent' | 'not_persistent' | 'unknown';

type PersistentStorage = Pick<StorageManager, 'persisted' | 'persist'>;

/**
 * Pede ao navegador que não apague as cópias do IndexedDB para liberar espaço. Sem esse
 * pedido atendido, o navegador pode descartá-las com o aparelho cheio (ADR-021). Uma falha
 * ou a falta do recurso não é recusa: fica `unknown`, e a tela não alarma sem saber.
 */
export async function requestPersistentStorage(
  storage: PersistentStorage | undefined,
): Promise<StoragePersistence> {
  if (!storage) return 'unknown';
  try {
    if (await storage.persisted()) return 'persistent';
    return (await storage.persist()) ? 'persistent' : 'not_persistent';
  } catch {
    return 'unknown';
  }
}
