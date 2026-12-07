/**
 * Solenidades e festas de data fixa do Calendário Romano Geral. Memórias ficam de fora: não
 * mudam o tempo, e o app não as usa. Calendários do Brasil e das dioceses não entram aqui
 * enquanto não forem conferidos contra o Diretório da CNBB (DECISIONS.md, DEM-005).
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
  name: string,
  precedence: Precedence,
  color: LiturgicalColorName,
  of?: Celebration['of'],
): FixedCelebration => ({
  monthDay,
  name,
  precedence,
  color,
  gloria: true,
  transferable: precedence === 3,
  ...(of ? { of } : {}),
});

const solemnity = (
  monthDay: string,
  name: string,
  color: LiturgicalColorName,
  of?: Celebration['of'],
) => ({ ...celebration(monthDay, name, 3, color, of), solemnity: true });

const feastOfTheLord = (monthDay: string, name: string, color: LiturgicalColorName) =>
  celebration(monthDay, name, 5, color, 'lord');

const feast = (monthDay: string, name: string, color: LiturgicalColorName) =>
  celebration(monthDay, name, 7, color);

/** Fica na posição das solenidades, sem Glória, e não é transferida. */
const ALL_SOULS: FixedCelebration = {
  ...solemnity('11-02', 'Comemoração de Todos os Fiéis Defuntos', 'purple'),
  gloria: false,
  transferable: false,
  solemnity: false,
};

export const ANNUNCIATION = solemnity('03-25', 'Anunciação do Senhor', 'white', 'lord');

export const FIXED_CELEBRATIONS: readonly FixedCelebration[] = [
  solemnity('01-01', 'Santa Maria, Mãe de Deus', 'white', 'mary'),
  feast('01-25', 'Conversão de São Paulo, Apóstolo', 'white'),
  feastOfTheLord('02-02', 'Apresentação do Senhor', 'white'),
  feast('02-22', 'Cátedra de São Pedro, Apóstolo', 'white'),
  solemnity('03-19', 'São José, Esposo da Bem-aventurada Virgem Maria', 'white'),
  ANNUNCIATION,
  feast('04-25', 'São Marcos, Evangelista', 'red'),
  feast('05-03', 'São Filipe e São Tiago, Apóstolos', 'red'),
  feast('05-14', 'São Matias, Apóstolo', 'red'),
  feast('05-31', 'Visitação da Bem-aventurada Virgem Maria', 'white'),
  solemnity('06-24', 'Natividade de São João Batista', 'white'),
  solemnity('06-29', 'São Pedro e São Paulo, Apóstolos', 'red'),
  feast('07-03', 'São Tomé, Apóstolo', 'red'),
  feast('07-22', 'Santa Maria Madalena', 'white'),
  feast('07-25', 'São Tiago, Apóstolo', 'red'),
  feastOfTheLord('08-06', 'Transfiguração do Senhor', 'white'),
  feast('08-10', 'São Lourenço, diácono e mártir', 'red'),
  solemnity('08-15', 'Assunção da Bem-aventurada Virgem Maria', 'white', 'mary'),
  feast('08-24', 'São Bartolomeu, Apóstolo', 'red'),
  feast('09-08', 'Natividade da Bem-aventurada Virgem Maria', 'white'),
  feastOfTheLord('09-14', 'Exaltação da Santa Cruz', 'red'),
  feast('09-21', 'São Mateus, Apóstolo e Evangelista', 'red'),
  feast('09-29', 'São Miguel, São Gabriel e São Rafael, Arcanjos', 'white'),
  feast('10-18', 'São Lucas, Evangelista', 'red'),
  feast('10-28', 'São Simão e São Judas, Apóstolos', 'red'),
  solemnity('11-01', 'Todos os Santos', 'white'),
  ALL_SOULS,
  feastOfTheLord('11-09', 'Dedicação da Basílica do Latrão', 'white'),
  feast('11-30', 'Santo André, Apóstolo', 'red'),
  solemnity('12-08', 'Imaculada Conceição da Bem-aventurada Virgem Maria', 'white', 'mary'),
  feast('12-26', 'Santo Estêvão, primeiro mártir', 'red'),
  feast('12-27', 'São João, Apóstolo e Evangelista', 'white'),
  feast('12-28', 'Santos Inocentes, mártires', 'red'),
];
