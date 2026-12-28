import type { PublicSongFilter } from '@missa/api-client';
import { interfaceMessages as t } from '@missa/i18n';

export const listTitle = (filter: PublicSongFilter): string =>
  'moment' in filter ? t.songLists.moments[filter.moment] : t.songLists.seasons[filter.season];
