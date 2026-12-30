import type { Messages } from '@missa/i18n';
import type { SignupNotice } from '../application/ports';

/** O título e o corpo da notificação de contas novas (BR85). */
export function signupText({ names }: SignupNotice, t: Messages) {
  const { title, body, unnamed } = t.server.signups;
  return { title: title(names.length), body: body(names[0] || unnamed, names.length - 1) };
}
