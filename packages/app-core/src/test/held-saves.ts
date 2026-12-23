import { ApiError } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

export const withoutSetlist = {
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, enabled: false },
};

export const withoutEither = {
  ...withoutSetlist,
  start: { ...withoutSetlist.start, enabled: false },
};

interface HeldSave {
  readonly body: NotificationPreferences;
  /** O servidor grava agora e responde. */
  readonly answer: () => Promise<void>;
  /** Só responde: quem gravou foi a conta de quando o pedido saiu. */
  readonly accepted: () => void;
  /** A resposta não chega, como numa queda da rede. */
  readonly fail: () => void;
}

/** Segura cada salvamento até o teste mandar o servidor responder, como numa rede lenta. */
export function holdSaves(mock: MockApiClient): HeldSave[] {
  const store = mock.client.notifications.changePreferences;
  const held: HeldSave[] = [];
  mock.client.notifications.changePreferences = (body) =>
    new Promise((resolve, reject) => {
      held.push({
        body,
        answer: async () => resolve(await store(body)),
        accepted: () => resolve(body),
        fail: () => reject(new ApiError('network')),
      });
    });
  return held;
}

/** Responde o salvamento que está a caminho. */
export const next = async (held: HeldSave[], answer: (save: HeldSave) => Promise<void> | void) => {
  await waitFor(() => expect(held).toHaveLength(1));
  const [save] = held.splice(0);
  await act(async () => save && answer(save));
};
export const answered = (save: HeldSave) => save.answer();
export const failed = (save: HeldSave) => save.fail();
