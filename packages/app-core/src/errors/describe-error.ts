import type { Messages } from '@missa/i18n';
import { providerOfLinkError } from '../catalog/link-messages';
import { isApiError } from '@missa/api-client';

export interface ErrorDescription {
  readonly kind: 'offline' | 'forbidden' | 'error';
  readonly title: string;
  readonly message: string;
}

/** Traduz erros da API em mensagens de interface. */
export function describeError(error: unknown, t: Messages): ErrorDescription {
  const failed = (text: { title: string; message: string }): ErrorDescription => ({
    kind: 'error',
    ...text,
  });
  if (!isApiError(error)) return failed(t.errors.generic);
  const recurrenceRefusal = t.events.recurrence.refusals[error.message];
  if (recurrenceRefusal && (error.kind === 'validation' || error.kind === 'conflict')) {
    return failed({ title: t.events.recurrence.refusedTitle, message: recurrenceRefusal });
  }
  const conversionRefusal = t.events.conversion.refusals[error.message];
  if (conversionRefusal && error.kind === 'conflict') {
    return failed({ title: t.events.conversion.refusedTitle, message: conversionRefusal });
  }
  const templateRefusal = t.momentTemplates.refusals[error.message];
  if (templateRefusal && (error.kind === 'validation' || error.kind === 'conflict')) {
    return failed({ title: t.momentTemplates.title, message: templateRefusal });
  }
  switch (error.kind) {
    case 'network':
      return { kind: 'offline', ...t.errors.offline };
    case 'forbidden':
      return { kind: 'forbidden', ...t.errors.forbidden };
    case 'unauthorized':
      return failed(t.errors.unauthorized);
    case 'not_found':
      if (error.message === 'share-not-found') {
        return failed({
          title: t.sharedSetlist.notFoundTitle,
          message: t.sharedSetlist.notFoundMessage,
        });
      }
      return failed(t.errors.notFound);
    case 'conflict':
      if (error.message && error.message in t.setlistShare.refusals) {
        return failed({
          title: t.setlistShare.title,
          message: t.setlistShare.refusals[error.message] ?? t.errors.conflict.message,
        });
      }
      return failed(t.errors.conflict);
    case 'validation':
      if (error.message === 'invalid-youtube-link' || error.message === 'invalid-spotify-link') {
        return failed({
          title: t.errors.linkRejectedTitle,
          message: t.media.invalidLink[providerOfLinkError[error.message]],
        });
      }
      if (error.message === 'shared-type-mismatch') {
        return failed({ title: t.setlist.reuse, message: t.sharedSetlist.typeMismatch });
      }
      if (error.message === 'empty-source-setlist') {
        return failed({ title: t.setlist.reuse, message: t.setlist.reuseEmptySource });
      }
      if (error.message && error.message in t.playlists.refusals) {
        return failed({
          title: t.playlists.title,
          message: t.playlists.refusals[error.message] ?? t.errors.validation.message,
        });
      }
      if (error.message && error.message in t.events.dates.refusals) {
        return failed({
          title: t.events.dates.refusedTitle,
          message: t.events.dates.refusals[error.message] ?? t.errors.validation.message,
        });
      }
      return failed(t.errors.validation);
    case 'rate_limited':
      return failed(t.errors.rateLimited);
    case 'server':
      if (!error.supportId) return failed(t.errors.generic);
      return failed({
        title: t.errors.generic.title,
        message: [t.errors.generic.message, t.errors.supportCode + ': ' + error.supportId].join(
          ' ',
        ),
      });
  }
}
