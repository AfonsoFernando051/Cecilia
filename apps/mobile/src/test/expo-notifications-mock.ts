/**
 * `expo-notifications` nos testes: a permissão, o token e os toques nos avisos, em memória.
 * Mude `notificationsDevice` antes de usar o aparelho; `resetNotificationsDevice` roda depois de
 * cada teste.
 */
import { PermissionStatus, type PermissionResponse } from 'expo';

const permissionOf = (status: PermissionStatus, canAskAgain: boolean): PermissionResponse => ({
  status,
  granted: status === PermissionStatus.GRANTED,
  canAskAgain,
  expires: 'never',
});

/** Como o sistema descreve a permissão de notificações. */
export const NOTIFICATION_PERMISSIONS = {
  granted: permissionOf(PermissionStatus.GRANTED, true),
  unanswered: permissionOf(PermissionStatus.UNDETERMINED, true),
  denied: permissionOf(PermissionStatus.DENIED, true),
  /** O sistema não pergunta mais. */
  blocked: permissionOf(PermissionStatus.DENIED, false),
};

export const DEFAULT_ACTION_IDENTIFIER = 'expo.modules.notifications.actions.DEFAULT';
export const AndroidImportance = { DEFAULT: 3, HIGH: 4 } as const;

interface Response {
  readonly actionIdentifier: string;
  readonly notification: { request: { content: { data: Record<string, unknown> | null } } };
}

const responseOf = (data: Record<string, unknown> | null): Response => ({
  actionIdentifier: DEFAULT_ACTION_IDENTIFIER,
  notification: { request: { content: { data } } },
});

const initialDevice = () => ({
  permission: NOTIFICATION_PERMISSIONS.granted,
  /** A resposta do sistema ao pedido de permissão. */
  answer: NOTIFICATION_PERMISSIONS.granted,
  token: 'token-fcm-do-aparelho',
  tokenError: null as Error | null,
  /** O toque que abriu o app, antes de o JavaScript carregar. */
  lastResponse: null as Response | null,
  listeners: new Set<(response: Response) => void>(),
});

export const notificationsDevice = initialDevice();

export const getPermissionsAsync = jest.fn(async () => notificationsDevice.permission);
export const requestPermissionsAsync = jest.fn(async () => {
  notificationsDevice.permission = notificationsDevice.answer;
  return notificationsDevice.answer;
});
export const getDevicePushTokenAsync = jest.fn(async () => {
  if (notificationsDevice.tokenError) throw notificationsDevice.tokenError;
  return { type: 'android', data: notificationsDevice.token };
});
export const setNotificationChannelAsync = jest.fn(async () => null);
export const setNotificationHandler = jest.fn();
export const getLastNotificationResponseAsync = jest.fn(
  async () => notificationsDevice.lastResponse,
);
export const clearLastNotificationResponseAsync = jest.fn(async () => {
  notificationsDevice.lastResponse = null;
});
export const addNotificationResponseReceivedListener = jest.fn(
  (listener: (response: Response) => void) => {
    notificationsDevice.listeners.add(listener);
    return { remove: () => notificationsDevice.listeners.delete(listener) };
  },
);

/** A pessoa toca num aviso com o app aberto ou em segundo plano. */
export function tapNotification(data: Record<string, unknown> | null, action?: string) {
  const response = { ...responseOf(data), actionIdentifier: action ?? DEFAULT_ACTION_IDENTIFIER };
  for (const listener of notificationsDevice.listeners) listener(response);
}

/** O app fechado abre pelo toque num aviso. */
export function openedByNotification(data: Record<string, unknown> | null) {
  notificationsDevice.lastResponse = responseOf(data);
}

export function resetNotificationsDevice() {
  Object.assign(notificationsDevice, initialDevice());
  for (const mock of [
    getPermissionsAsync,
    requestPermissionsAsync,
    getDevicePushTokenAsync,
    setNotificationChannelAsync,
    setNotificationHandler,
    getLastNotificationResponseAsync,
    clearLastNotificationResponseAsync,
    addNotificationResponseReceivedListener,
  ]) {
    mock.mockClear();
  }
}
