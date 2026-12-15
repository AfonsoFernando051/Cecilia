/** Traços, casas, técnicas (h, p, b, r, s, t, v, x, /, \, ~), barras, parênteses e repetições. */
const STAFF_BODY = String.raw`[-–—\d\s|hpbrstvxX/\\~().*^<>=:]`;
const NAMED_STAFF = new RegExp(String.raw`^\s*[A-Ga-g][#b]?\s*\|${STAFF_BODY}*$`);
const BARE_STAFF = new RegExp(String.raw`^${STAFF_BODY}*-{3,}${STAFF_BODY}*$`);

/** Linha da pauta de uma tablatura com o nome da corda, como `E|--0--3--|`. */
export function isNamedTabStaff(text: string): boolean {
  return NAMED_STAFF.test(text);
}

/**
 * Linha que só parece pauta, sem o nome da corda, como `--0--3--|`. Sozinha pode ser um
 * traço de separação; quem a lê decide pelo que há em volta.
 */
export function isBareTabStaff(text: string): boolean {
  return BARE_STAFF.test(text);
}
