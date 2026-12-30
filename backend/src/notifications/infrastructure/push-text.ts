import type { Messages } from '@missa/i18n';
import type { PushNotice } from '../application/ports';
import { reminderText } from './reminder-text';
import { signupText } from './signup-text';

/** O que a notificação mostra, de qualquer motivo. */
export const pushText = (notice: PushNotice, t: Messages) =>
  notice.kind === 'signup' ? signupText(notice, t) : reminderText(notice, t);
