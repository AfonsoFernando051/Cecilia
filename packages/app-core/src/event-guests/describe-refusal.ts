import { isApiError } from '@missa/api-client';
import type { Messages } from '@missa/i18n';
import { describeError } from '../errors/describe-error';

/** As recusas do convite têm texto próprio; o resto, o da interface. */
export function describeInvitationRefusal(error: unknown, t: Messages): string {
  const refusal = isApiError(error) ? t.eventInvite.refusals[error.message] : undefined;
  return refusal ?? describeError(error, t).message;
}
