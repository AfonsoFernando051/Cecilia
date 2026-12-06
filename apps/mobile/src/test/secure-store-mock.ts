/** Armazenamento seguro em memória; sobrevive a remontar o app dentro de um teste. */
export const items = new Map<string, string>();
export const writes: { key: string; options: unknown }[] = [];

export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 'when-unlocked-this-device-only';

export const getItemAsync = async (key: string) => items.get(key) ?? null;

export const setItemAsync = async (key: string, value: string, options?: unknown) => {
  writes.push({ key, options });
  items.set(key, value);
};

export const deleteItemAsync = async (key: string) => {
  items.delete(key);
};
