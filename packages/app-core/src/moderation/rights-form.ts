import { checkRights, WORLDWIDE, type RightsGrant, type RightsUses } from '@missa/domain';

/** O que a moderação preenche ao aprovar (DEM-004). */
export interface ApprovalFields {
  readonly grantor: string;
  readonly evidence: string;
  readonly attribution: string;
  /** Códigos de país separados por vírgula ou espaço, ou "mundo". */
  readonly territory: string;
  /** AAAA-MM-DD; ignorada quando `noTerm`. */
  readonly expiresOn: string;
  /** Escolha explícita de uma autorização sem prazo. */
  readonly noTerm: boolean;
  readonly uses: RightsUses;
}

export type ApprovalErrors = Partial<
  Record<'grantor' | 'evidence' | 'attribution' | 'territory' | 'expiresOn' | 'display', string>
>;

const WORLD_WORDS = new Set(['mundo', WORLDWIDE]);

/** "br, pt" vira `['BR', 'PT']`; "mundo" vira `['world']`. */
export function parseTerritory(text: string): string[] {
  const words = text
    .split(/[\s,;]+/)
    .map((word) => word.trim())
    .filter(Boolean);
  if (words.length === 1 && WORLD_WORDS.has((words[0] ?? '').toLowerCase())) return [WORLDWIDE];
  return words.map((word) => word.toUpperCase());
}

export const toRightsGrant = (fields: ApprovalFields): RightsGrant => ({
  grantor: fields.grantor,
  evidence: fields.evidence,
  attribution: fields.attribution,
  territory: parseTerritory(fields.territory),
  expiresOn: fields.noTerm ? null : fields.expiresOn.trim(),
  uses: fields.uses,
});

const MESSAGES = {
  grantor: 'Informe quem autorizou.',
  evidence: 'Informe a evidência da autorização.',
  attribution: 'Informe a atribuição exigida.',
  territory: 'Informe o território: códigos de país, como BR, ou "mundo".',
  noTerm: 'Informe a validade ou marque "Sem prazo definido".',
  date: 'Use a data no formato AAAA-MM-DD.',
  expired: 'A validade já passou.',
  display: 'Confirme que a autorização cobre a exibição da letra e da cifra.',
} as const;

/** Uma autorização sem defeito, para conferir cada campo do formulário sozinho. */
const SOUND: RightsGrant = {
  grantor: 'x',
  evidence: 'x',
  attribution: 'x',
  territory: [WORLDWIDE],
  expiresOn: null,
  uses: { display: true, transposition: false, offline: false, pdfExport: false },
};

/** O que falta no formulário, por campo, antes de pedir a aprovação ao servidor. */
export function approvalErrors(fields: ApprovalFields, today: string): ApprovalErrors {
  const grant = toRightsGrant(fields);
  const problem = (change: Partial<RightsGrant>) => checkRights({ ...SOUND, ...change }, today);
  const term = fields.noTerm ? null : grant.expiresOn;
  const termProblem = term === null || term === '' ? null : problem({ expiresOn: term });
  return {
    ...(problem({ grantor: grant.grantor }) ? { grantor: MESSAGES.grantor } : {}),
    ...(problem({ evidence: grant.evidence }) ? { evidence: MESSAGES.evidence } : {}),
    ...(problem({ attribution: grant.attribution }) ? { attribution: MESSAGES.attribution } : {}),
    ...(problem({ territory: grant.territory }) ? { territory: MESSAGES.territory } : {}),
    ...(term === '' ? { expiresOn: MESSAGES.noTerm } : {}),
    ...(termProblem === 'invalid-expiry' ? { expiresOn: MESSAGES.date } : {}),
    ...(termProblem === 'expired' ? { expiresOn: MESSAGES.expired } : {}),
    ...(problem({ uses: grant.uses }) ? { display: MESSAGES.display } : {}),
  };
}
