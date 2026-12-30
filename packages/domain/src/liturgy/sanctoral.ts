/**
 * Solenidades e festas de data fixa do Calendário Romano Geral. Memórias ficam de fora: não
 * mudam o tempo, e o app não as usa. O que é próprio do Brasil está em
 * `brazil.ts`; calendários de diocese não entram enquanto não forem conferidos (DEM-005).
 */
import type { Celebration, Precedence } from './precedence';
import type { LiturgicalColorName } from './types';

export interface FixedCelebration extends Celebration {
  /** "MM-DD" */
  readonly monthDay: string;
  /** Solenidade impedida passa para outro dia; as demais celebrações são omitidas (n. 60). */
  readonly transferable: boolean;
}

const celebration = (
  monthDay: string,
  id: string,
  name: string,
  precedence: Precedence,
  color: LiturgicalColorName,
  of?: Celebration['of'],
): FixedCelebration => ({
  monthDay,
  id,
  name,
  precedence,
  color,
  gloria: true,
  transferable: precedence === 3,
  ...(of ? { of } : {}),
});

export const solemnity = (
  monthDay: string,
  id: string,
  name: string,
  color: LiturgicalColorName,
  of?: Celebration['of'],
) => ({ ...celebration(monthDay, id, name, 3, color, of), solemnity: true });

const feastOfTheLord = (monthDay: string, id: string, name: string, color: LiturgicalColorName) =>
  celebration(monthDay, id, name, 5, color, 'lord');

const feast = (monthDay: string, id: string, name: string, color: LiturgicalColorName) =>
  celebration(monthDay, id, name, 7, color);

/** Fica na posição das solenidades, sem Glória, e não é transferida. */
const ALL_SOULS: FixedCelebration = {
  ...solemnity('11-02', 'all-souls', 'Comemoração de Todos os Fiéis Defuntos', 'purple'),
  gloria: false,
  transferable: false,
  solemnity: false,
};

export const ANNUNCIATION = solemnity(
  '03-25',
  'annunciation',
  'Anunciação do Senhor',
  'white',
  'lord',
);

export const FIXED_CELEBRATIONS: readonly FixedCelebration[] = [
  solemnity('01-01', 'mary-mother-of-god', 'Santa Maria, Mãe de Deus', 'white', 'mary'),
  feast('01-25', 'conversion-of-paul', 'Conversão de São Paulo, Apóstolo', 'white'),
  feastOfTheLord('02-02', 'presentation-of-the-lord', 'Apresentação do Senhor', 'white'),
  feast('02-22', 'chair-of-peter', 'Cátedra de São Pedro, Apóstolo', 'white'),
  solemnity('03-19', 'joseph', 'São José, Esposo da Bem-aventurada Virgem Maria', 'white'),
  ANNUNCIATION,
  feast('04-25', 'mark', 'São Marcos, Evangelista', 'red'),
  feast('05-03', 'philip-and-james', 'São Filipe e São Tiago, Apóstolos', 'red'),
  feast('05-14', 'matthias', 'São Matias, Apóstolo', 'red'),
  feast('05-31', 'visitation', 'Visitação da Bem-aventurada Virgem Maria', 'white'),
  solemnity('06-24', 'birth-of-john-the-baptist', 'Natividade de São João Batista', 'white'),
  solemnity('06-29', 'peter-and-paul', 'São Pedro e São Paulo, Apóstolos', 'red'),
  feast('07-03', 'thomas', 'São Tomé, Apóstolo', 'red'),
  feast('07-22', 'mary-magdalene', 'Santa Maria Madalena', 'white'),
  feast('07-25', 'james', 'São Tiago, Apóstolo', 'red'),
  {
    ...feastOfTheLord('08-06', 'transfiguration', 'Transfiguração do Senhor', 'white'),
    byCycle: true,
  },
  feast('08-10', 'lawrence', 'São Lourenço, diácono e mártir', 'red'),
  solemnity('08-15', 'assumption', 'Assunção da Bem-aventurada Virgem Maria', 'white', 'mary'),
  feast('08-24', 'bartholomew', 'São Bartolomeu, Apóstolo', 'red'),
  feast('09-08', 'birth-of-mary', 'Natividade da Bem-aventurada Virgem Maria', 'white'),
  feastOfTheLord('09-14', 'exaltation-of-the-cross', 'Exaltação da Santa Cruz', 'red'),
  feast('09-21', 'matthew', 'São Mateus, Apóstolo e Evangelista', 'red'),
  feast('09-29', 'archangels', 'São Miguel, São Gabriel e São Rafael, Arcanjos', 'white'),
  feast('10-18', 'luke', 'São Lucas, Evangelista', 'red'),
  feast('10-28', 'simon-and-jude', 'São Simão e São Judas, Apóstolos', 'red'),
  solemnity('11-01', 'all-saints', 'Todos os Santos', 'white'),
  ALL_SOULS,
  feastOfTheLord('11-09', 'lateran-basilica', 'Dedicação da Basílica do Latrão', 'white'),
  feast('11-30', 'andrew', 'Santo André, Apóstolo', 'red'),
  solemnity(
    '12-08',
    'immaculate-conception',
    'Imaculada Conceição da Bem-aventurada Virgem Maria',
    'white',
    'mary',
  ),
  feast('12-26', 'stephen', 'Santo Estêvão, primeiro mártir', 'red'),
  feast('12-27', 'john', 'São João, Apóstolo e Evangelista', 'white'),
  feast('12-28', 'holy-innocents', 'Santos Inocentes, mártires', 'red'),
];
