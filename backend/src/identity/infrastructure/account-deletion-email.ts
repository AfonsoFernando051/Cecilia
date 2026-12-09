import type { Messages } from '@missa/i18n';
import type { AccountDeletionNotice } from '../application/ports';

export const accountDeletionEmail = ({ graceDays }: AccountDeletionNotice, t: Messages) => {
  const { subject, requested, undo, notYou } = t.server.accountDeletion;
  return { subject, text: [requested, '', undo(graceDays), '', notYou].join('\n') };
};
