import type { DeviceSubscription } from '@missa/api-client';
import type { PushDevice, PushDeviceRegistration } from '@missa/app-core';
import { vi } from 'vitest';

export const browserSubscription: DeviceSubscription = {
  platform: 'web',
  endpoint: 'https://push.example.test/inscricao',
  keys: { p256dh: 'ponto', auth: 'segredo' },
};

/** As notificações do navegador, que respondem ao pedido de permissão como o teste mandar. */
export function fakePushDevice({
  answer = { ok: true, subscription: browserSubscription },
  refusal = null,
}: {
  answer?: PushDeviceRegistration;
  refusal?: 'blocked' | 'unsupported' | null;
} = {}) {
  let listener: ((eventId: string) => void) | null = null;
  const device = {
    platform: 'web',
    refusal: () => refusal,
    register: vi.fn(async () => answer),
    currentSubscription: vi.fn(async () => (answer.ok ? answer.subscription : null)),
    onOpenEvent: vi.fn((next: (eventId: string) => void) => {
      listener = next;
      return () => {
        listener = null;
      };
    }),
  } satisfies PushDevice;
  /** O service worker pede para abrir o evento da notificação tocada. */
  return { device, click: (eventId: string) => listener?.(eventId) };
}
