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

const NOT_RECORDED = 'Não registrado';

/** "2027-06-30" como "30/06/2027", sem passar por fuso horário. */
const brDate = (isoDate: string) => isoDate.split('-').reverse().join('/');

function describeTerritory(territory: readonly string[] | null): string {
  if (territory === null) return NOT_RECORDED;
  return territory.length === 1 && territory[0] === WORLDWIDE ? 'Mundo todo' : territory.join(', ');
}

/**
 * O registro da autorização em texto para a moderação. Um registro anterior ao modelo
 * completo não diz quem autorizou nem o prazo: o texto não inventa o que ele não tem.
 */
export function describeRights(rights: RecordedRights): RightsDescription {
  const complete = rights.grantor !== null;
  const uses = [
    ...(rights.uses.display ? ['Exibição da letra e da cifra'] : []),
    ...(rights.uses.transposition ? ['Transposição'] : []),
    ...(rights.uses.offline ? ['Cópia offline'] : []),
    ...(rights.uses.pdfExport ? ['Exportação em PDF'] : []),
  ];
  return {
    grantor: rights.grantor ?? NOT_RECORDED,
    evidence: rights.evidence,
    attribution: rights.attribution ?? NOT_RECORDED,
    territory: describeTerritory(rights.territory),
    term: !complete
      ? NOT_RECORDED
      : rights.expiresOn === null
        ? 'Sem prazo definido'
        : `Até ${brDate(rights.expiresOn)}`,
    uses,
  };
}
