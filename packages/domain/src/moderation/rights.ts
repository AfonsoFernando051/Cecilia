/** Usos concedidos por quem autorizou a obra (DEM-004). A exibição é a base da publicação. */
export interface RightsUses {
  /** Publicação da letra e da cifra. */
  readonly display: boolean;
  readonly transposition: boolean;
  /** Cópia no aparelho para uso sem conexão. */
  readonly offline: boolean;
  readonly pdfExport: boolean;
}

/** Território que vale para o mundo todo; sozinho na lista. */
export const WORLDWIDE = 'world';

/** Autorização registrada pela moderação ao aprovar uma versão. */
export interface RightsGrant {
  /** Quem autorizou e em que condição, como "autor da obra". */
  readonly grantor: string;
  /** Onde está a autorização escrita; visível só à moderação (BR05). */
  readonly evidence: string;
  /** Atribuição que o titular exige ao exibir a obra. */
  readonly attribution: string;
  /** `['world']` ou códigos de país ISO 3166-1 de duas letras, em maiúsculas. */
  readonly territory: readonly string[];
  /** Último dia de validade (AAAA-MM-DD); `null` quando a autorização não tem prazo. */
  readonly expiresOn: string | null;
  readonly uses: RightsUses;
}

export type RightsError =
  | 'missing-grantor'
  | 'missing-evidence'
  | 'missing-attribution'
  | 'missing-coverage'
  | 'invalid-territory'
  | 'invalid-expiry'
  | 'expired';

const COUNTRY = /^[A-Z]{2}$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isTerritory(territory: readonly string[]): boolean {
  if (territory.length === 0 || new Set(territory).size !== territory.length) return false;
  if (territory.includes(WORLDWIDE)) return territory.length === 1;
  return territory.every((code) => COUNTRY.test(code));
}

/** Uma data que existe no calendário, no formato AAAA-MM-DD. */
function isCalendarDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** O que impede de registrar a autorização, ou `null`. `today` é AAAA-MM-DD, em UTC. */
export function checkRights(grant: RightsGrant, today: string): RightsError | null {
  if (!grant.grantor.trim()) return 'missing-grantor';
  if (!grant.evidence.trim()) return 'missing-evidence';
  if (!grant.attribution.trim()) return 'missing-attribution';
  if (!grant.uses.display) return 'missing-coverage';
  if (!isTerritory(grant.territory)) return 'invalid-territory';
  if (grant.expiresOn !== null) {
    if (!isCalendarDate(grant.expiresOn)) return 'invalid-expiry';
    if (grant.expiresOn < today) return 'expired';
  }
  return null;
}

/** Os usos além da exibição que valem hoje. */
export interface VersionPermissions {
  readonly transposition: boolean;
  readonly offline: boolean;
  readonly pdfExport: boolean;
}

export interface StoredPermissions extends VersionPermissions {
  readonly expiresOn: string | null;
}

const NONE: VersionPermissions = { transposition: false, offline: false, pdfExport: false };

/**
 * O que a autorização permite além da exibição. Sem registro, ou vencida, só a exibição
 * continua: o que fazer com a cifra de uma autorização vencida ainda não foi decidido.
 */
export function permissionsOf(stored: StoredPermissions | null, today: string): VersionPermissions {
  if (!stored || (stored.expiresOn !== null && stored.expiresOn < today)) return NONE;
  const { transposition, offline, pdfExport } = stored;
  return { transposition, offline, pdfExport };
}
