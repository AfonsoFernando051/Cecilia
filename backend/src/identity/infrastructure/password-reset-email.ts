import type { Messages } from '@missa/i18n';
import type { PasswordResetMessage } from '../application/ports';

export const passwordResetEmail = ({ link, minutes }: PasswordResetMessage, t: Messages) => {
  const { subject, requested, openLink, ignore } = t.server.passwordReset;
  return { subject, text: [requested, '', openLink(minutes), link, '', ignore].join('\n') };
};
