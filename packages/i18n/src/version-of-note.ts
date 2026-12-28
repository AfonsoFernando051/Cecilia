import type { VersionOf } from '@missa/domain';
import type { Messages } from './messages';

/** O registro de quem associou a música, ou a tornou principal (BR58). */
export const versionOfNote = (versionOf: VersionOf | null, t: Messages): string => {
  if (!versionOf) return t.versions.principal;
  const kind = t.versions.badges[versionOf.kind];
  return versionOf.main ? `${kind}: ${versionOf.main.title} — ${versionOf.main.artist}` : kind;
};
