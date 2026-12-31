import type { PitchClass } from '../types';

/** Notas de um acorde como distância em semitons da raiz. */
export interface ChordTones {
  /** Sem estas notas o desenho não é o acorde. */
  readonly required: readonly PitchClass[];
  /** O violão costuma deixar estas de fora: a quinta de acorde com sétima ou extensão e as extensões intermediárias. */
  readonly optional: readonly PitchClass[];
}

const SECOND = 2;
const MINOR_THIRD = 3;
const MAJOR_THIRD = 4;
const FOURTH = 5;
const DIMINISHED_FIFTH = 6;
const FIFTH = 7;
const AUGMENTED_FIFTH = 8;
const SIXTH = 9;
const DIMINISHED_SEVENTH = 9;
const MINOR_SEVENTH = 10;
const MAJOR_SEVENTH = 11;

/** Nota da extensão por número, sem alteração, com bemol e com sustenido. */
const EXTENSIONS: Readonly<
  Record<string, readonly [natural: number, flat: number, sharp: number]>
> = {
  '5': [FIFTH, DIMINISHED_FIFTH, AUGMENTED_FIFTH],
  '9': [2, 1, 3],
  '11': [5, 4, 6],
  '13': [9, 8, 10],
};

/** Extensões empilhadas: 9 traz a sétima; 11 e 13 deixam as intermediárias opcionais. */
const STACKED_OPTIONAL: Readonly<Record<string, readonly number[]>> = {
  '9': [],
  '11': [2],
  '13': [2, 5],
};

const TOKEN =
  /^(?:7M|maj|min|dim|aug|sus2|sus4|sus|add(?:13|11|9|4|2)|[#b]?(?:13|11|9|7|6|5|4|2)[-+]?|m|M|-|\+|°|º|ø|Δ|\(|\))/;

interface Spec {
  third: number;
  fifth: number;
  seventh: number | null;
  sixth: boolean;
  majorSeventh: boolean;
  diminished: boolean;
  powerChord: boolean;
  added: Set<number>;
  optional: Set<number>;
  numbersSeen: Set<string>;
  depth: number;
}

function newSpec(): Spec {
  return {
    third: MAJOR_THIRD,
    fifth: FIFTH,
    seventh: null,
    sixth: false,
    majorSeventh: false,
    diminished: false,
    powerChord: false,
    added: new Set(),
    optional: new Set(),
    numbersSeen: new Set(),
    depth: 0,
  };
}

function plainSeventh(spec: Spec): number {
  if (spec.majorSeventh) return MAJOR_SEVENTH;
  return spec.diminished ? DIMINISHED_SEVENTH : MINOR_SEVENTH;
}

/** Aplica um token ao acorde; `false` quando o token não faz sentido ali. */
function apply(spec: Spec, token: string, atStart: boolean): boolean {
  switch (token) {
    case '(':
      spec.depth += 1;
      return true;
    case ')':
      spec.depth -= 1;
      return spec.depth >= 0;
    case 'm':
    case 'min':
      spec.third = MINOR_THIRD;
      return true;
    case '-':
      spec.third = MINOR_THIRD;
      return atStart;
    case 'M':
    case 'maj':
    case 'Δ':
      spec.majorSeventh = true;
      return true;
    case '7M':
      spec.majorSeventh = true;
      spec.seventh = MAJOR_SEVENTH;
      return markSeen(spec, '7');
    case 'dim':
    case '°':
    case 'º':
      spec.third = MINOR_THIRD;
      spec.fifth = DIMINISHED_FIFTH;
      spec.diminished = true;
      return true;
    case 'ø':
      spec.third = MINOR_THIRD;
      spec.fifth = DIMINISHED_FIFTH;
      spec.seventh = MINOR_SEVENTH;
      return true;
    case 'aug':
    case '+':
      spec.fifth = AUGMENTED_FIFTH;
      return true;
    case 'sus2':
      spec.third = SECOND;
      return true;
    case 'sus4':
    case 'sus':
      spec.third = FOURTH;
      return true;
    default:
      return applyNumber(spec, token);
  }
}

function markSeen(spec: Spec, number: string): boolean {
  if (spec.numbersSeen.has(number)) return false;
  spec.numbersSeen.add(number);
  return true;
}

function applyNumber(spec: Spec, token: string): boolean {
  const added = /^add(13|11|9|4|2)$/.exec(token);
  if (added) {
    const number = added[1] ?? '';
    spec.added.add(EXTENSIONS[number]?.[0] ?? Number(number));
    return markSeen(spec, `add${number}`);
  }
  const match = /^([#b]?)(13|11|9|7|6|5|4|2)([-+]?)$/.exec(token);
  if (!match) return false;
  const [, before = '', number = '', after = ''] = match;
  if (!markSeen(spec, number)) return false;
  const alteration = before === '#' || after === '+' ? 2 : before === 'b' || after === '-' ? 1 : 0;
  const altered = alteration > 0;
  switch (number) {
    case '7':
      spec.seventh = plainSeventh(spec);
      return !altered;
    case '6':
      spec.sixth = true;
      return !altered;
    case '5':
      return applyFifth(spec, alteration, token);
    case '4':
      spec.third = FOURTH;
      return !altered;
    case '2':
      spec.added.add(SECOND);
      return !altered;
    default:
      return applyExtension(spec, number, alteration);
  }
}

function applyFifth(spec: Spec, alteration: number, token: string): boolean {
  if (alteration === 0) {
    // "5" sozinho é o acorde de potência; entre parênteses não muda nada
    spec.powerChord = token === '5' && spec.depth === 0;
    return true;
  }
  spec.fifth = EXTENSIONS['5']?.[alteration] ?? FIFTH;
  return true;
}

function applyExtension(spec: Spec, number: string, alteration: number): boolean {
  const offsets = EXTENSIONS[number];
  if (!offsets) return false;
  const offset = offsets[alteration] ?? offsets[0];
  // Fora dos parênteses o número implica a sétima (C9, C13); dentro, só acrescenta a nota.
  const stacked = spec.depth === 0 && alteration === 0;
  if (stacked && spec.seventh === null) spec.seventh = plainSeventh(spec);
  spec.added.add(offset);
  if (stacked) for (const skipped of STACKED_OPTIONAL[number] ?? []) spec.optional.add(skipped);
  return true;
}

/**
 * Lê o sufixo de um acorde e devolve as notas que o desenho precisa tocar.
 * Devolve `null` quando não sabe ler o sufixo: melhor sem desenho do que um desenho errado.
 */
export function chordTones(suffix: string): ChordTones | null {
  // 6/9 é sexta com nona; qualquer outra barra no sufixo não é lida.
  let rest = suffix.replace('6/9', '6add9').replace(/[\s,]/g, '');
  const spec = newSpec();
  let atStart = true;
  while (rest.length > 0) {
    const token = TOKEN.exec(rest)?.[0];
    if (token === undefined || !apply(spec, token, atStart)) return null;
    rest = rest.slice(token.length);
    atStart = false;
  }
  return spec.depth === 0 ? toTones(spec) : null;
}

function toTones(spec: Spec): ChordTones {
  const third = spec.powerChord ? [] : [spec.third];
  const fifthIsFlexible =
    spec.fifth === FIFTH &&
    !spec.powerChord &&
    (spec.seventh !== null || spec.sixth || spec.added.size > 0);
  const required = new Set<number>([
    0,
    ...third,
    ...(fifthIsFlexible ? [] : [spec.fifth]),
    ...(spec.seventh === null ? [] : [spec.seventh]),
    ...(spec.sixth ? [SIXTH] : []),
    ...spec.added,
  ]);
  const optional = new Set<number>([...(fifthIsFlexible ? [FIFTH] : []), ...spec.optional]);
  for (const offset of required) optional.delete(offset);
  return { required: [...required], optional: [...optional] };
}

/** Mesma qualidade escrita de jeitos diferentes (7M, maj7) tem a mesma assinatura. */
export function tonesSignature(tones: ChordTones): string {
  const sorted = (values: readonly number[]) => [...values].sort((a, b) => a - b).join(',');
  return `${sorted(tones.required)}|${sorted(tones.optional)}`;
}
