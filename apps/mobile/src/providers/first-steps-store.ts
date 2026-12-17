import type { FirstStepsStore } from '@missa/app-core';
import * as SecureStore from 'expo-secure-store';

function key(userId: string) {
  const encoded = Array.from(userId, (character) => character.codePointAt(0)?.toString(16)).join(
    '.',
  );
  return `missa.first-steps.${encoded}`;
}

let lastWrite = Promise.resolve();

export const firstStepsStore: FirstStepsStore = {
  async read(userId) {
    await lastWrite;
    return SecureStore.getItemAsync(key(userId));
  },
  write(userId, value) {
    const pending = lastWrite.then(() => SecureStore.setItemAsync(key(userId), value));
    lastWrite = pending.catch(() => undefined);
    return pending;
  },
};
