import type { Messages } from '@missa/i18n';
import type { RecordedRights } from '@missa/api-client';
import { WORLDWIDE } from '@missa/domain';

export interface RightsDescription {
  readonly grantor: string;
  readonly evidence: string;
  readonly attribution: string;
  readonly territory: string;
  readonly term: string;
  readonly uses: readonly string[];
}

/** "2027-06-30" como "30/06/2027", sem passar por fuso horário. */
const brDate = (isoDate: string) => isoDate.split('-').reverse().join('/');

function describeTerritory(territory: readonly string[] | null, t: Messages): string {
  if (territory === null) return t.moderation.rights.notRecorded;
  return territory.length === 1 && territory[0] === WORLDWIDE
    ? t.moderation.rights.worldwide
    : territory.join(', ');
}

/**
 * O registro da autorização em texto para a moderação. Um registro anterior ao modelo
 * completo não diz quem autorizou nem o prazo: o texto não inventa o que ele não tem.
 */
export function describeRights(rights: RecordedRights, t: Messages): RightsDescription {
  const text = t.moderation.rights;
  const complete = rights.grantor !== null;
  const uses = [
    ...(rights.uses.display ? [text.display] : []),
    ...(rights.uses.transposition ? [text.transposition] : []),
    ...(rights.uses.offline ? [text.offline] : []),
    ...(rights.uses.pdfExport ? [text.pdfExport] : []),
  ];
  return {
    grantor: rights.grantor ?? text.notRecorded,
    evidence: rights.evidence,
    attribution: rights.attribution ?? text.notRecorded,
    territory: describeTerritory(rights.territory, t),
    term: !complete
      ? text.notRecorded
      : rights.expiresOn === null
        ? text.noTerm
        : text.until(brDate(rights.expiresOn)),
    uses,
  };
}
