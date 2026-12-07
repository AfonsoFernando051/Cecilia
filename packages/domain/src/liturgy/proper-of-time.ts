/**
 * Próprio do Tempo: tempos, domingos, dias de semana e celebrações que se movem com o ano
 * (Normas Universais, nn. 6 e 18-44; cores pela IGMR 346; Glória pela IGMR 53).
 */
import { addDays, calendarDate, daysBetween, weekday, yearOf } from './calendar-date';
import { easterSunday } from './easter';
import type { Celebration, Precedence } from './precedence';
import type { LiturgicalColorName, LiturgicalSeason } from './types';

export interface TimeDay extends Celebration {
  readonly season: LiturgicalSeason;
}

const WEEKDAYS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

const weekdayName = (date: string) => WEEKDAYS[weekday(date)] ?? '';

/** Semana contada a partir de um domingo, começando em 1. */
const weekFrom = (sunday: string, date: string) => Math.floor(daysBetween(sunday, date) / 7) + 1;

/** O domingo mais próximo de 30 de novembro (n. 40). */
export function firstSundayOfAdvent(year: number): string {
  const andrew = calendarDate(year, 11, 30);
  const after = weekday(andrew);
  return addDays(andrew, after <= 3 ? -after : 7 - after);
}

/** O domingo depois de 6 de janeiro (n. 38). */
function baptismOfTheLord(year: number): string {
  const epiphany = calendarDate(year, 1, 6);
  return addDays(epiphany, 7 - weekday(epiphany));
}

type Build = (
  name: string,
  precedence: Precedence,
  color: LiturgicalColorName,
  gloria: boolean,
) => TimeDay;

const inSeason =
  (season: LiturgicalSeason): Build =>
  (name, precedence, color, gloria) => ({ season, name, precedence, color, gloria });

const ofTheLord = (day: TimeDay): TimeDay => ({ ...day, of: 'lord' });

const solemnityOfTheLord = (day: TimeDay): TimeDay => ({ ...ofTheLord(day), solemnity: true });

function christmasTime(date: string): TimeDay {
  const day = inSeason('christmas');
  const [month, dayOfMonth] = [Number(date.slice(5, 7)), Number(date.slice(8))];
  const sunday = weekday(date) === 0;
  if (month === 12) {
    if (dayOfMonth === 25) return solemnityOfTheLord(day('Natal do Senhor', 2, 'white', true));
    const noSundayInOctave = weekday(calendarDate(yearOf(date), 12, 25)) === 0;
    if (sunday || (noSundayInOctave && dayOfMonth === 30)) {
      return ofTheLord(day('Sagrada Família de Jesus, Maria e José', 5, 'white', true));
    }
    return day(`${dayOfMonth} de dezembro, na Oitava do Natal`, 9, 'white', true);
  }
  if (date === baptismOfTheLord(yearOf(date))) {
    return ofTheLord(day('Batismo do Senhor', 5, 'white', true));
  }
  if (dayOfMonth === 6) return solemnityOfTheLord(day('Epifania do Senhor', 2, 'white', true));
  if (sunday) return day('2º Domingo depois do Natal', 6, 'white', true);
  return day(`${weekdayName(date)} do Tempo do Natal`, 13, 'white', false);
}

function adventTime(date: string): TimeDay {
  const day = inSeason('advent');
  const week = weekFrom(firstSundayOfAdvent(yearOf(date)), date);
  if (weekday(date) === 0) {
    return day(`${week}º Domingo do Advento`, 2, week === 3 ? 'rose' : 'purple', false);
  }
  const lastDays = Number(date.slice(8)) >= 17 && date.slice(5, 7) === '12';
  const name = `${weekdayName(date)} da ${week}ª Semana do Advento`;
  return day(name, lastDays ? 9 : 13, 'purple', false);
}

function lentTime(date: string, easter: string): TimeDay {
  const day = inSeason('lent');
  const ashWednesday = addDays(easter, -46);
  const palmSunday = addDays(easter, -7);
  if (date === ashWednesday) return day('Quarta-feira de Cinzas', 2, 'purple', false);
  if (date === palmSunday) return day('Domingo de Ramos da Paixão do Senhor', 2, 'red', false);
  if (date > palmSunday) return day(`${weekdayName(date)} Santa`, 2, 'purple', false);
  const firstSunday = addDays(ashWednesday, 4);
  if (date < firstSunday) {
    return day(`${weekdayName(date)} depois das Cinzas`, 9, 'purple', false);
  }
  const week = weekFrom(firstSunday, date);
  if (weekday(date) === 0) {
    return day(`${week}º Domingo da Quaresma`, 2, week === 4 ? 'rose' : 'purple', false);
  }
  return day(`${weekdayName(date)} da ${week}ª Semana da Quaresma`, 9, 'purple', false);
}

function triduum(date: string, easter: string): TimeDay {
  const day = inSeason('triduum');
  switch (daysBetween(date, easter)) {
    case 3:
      return day('Quinta-feira Santa, Ceia do Senhor', 1, 'white', true);
    case 2:
      return day('Sexta-feira da Paixão do Senhor', 1, 'red', false);
    default:
      return day('Sábado Santo, Vigília Pascal', 1, 'white', true);
  }
}

/** Encerra o Tríduo e já é o primeiro dia do Tempo Pascal (nn. 19 e 22). */
const easterSundayDay = () =>
  inSeason('easter')('Domingo da Páscoa na Ressurreição do Senhor', 1, 'white', true);

function easterTime(date: string, easter: string): TimeDay {
  const day = inSeason('easter');
  const since = daysBetween(easter, date);
  if (since === 39) return solemnityOfTheLord(day('Ascensão do Senhor', 2, 'white', true));
  if (since === 49) return day('Domingo de Pentecostes', 2, 'red', true);
  if (since < 7) return day(`${weekdayName(date)} da Oitava da Páscoa`, 2, 'white', true);
  const week = weekFrom(easter, date);
  if (weekday(date) === 0) return day(`${week}º Domingo da Páscoa`, 2, 'white', true);
  return day(`${weekdayName(date)} da ${week}ª Semana da Páscoa`, 13, 'white', false);
}

/** Antes da Quaresma a contagem avança; depois de Pentecostes, termina na 34ª semana. */
function ordinaryWeek(date: string, easter: string): number {
  const year = yearOf(date);
  if (date < easter) return weekFrom(baptismOfTheLord(year), date);
  const sunday = addDays(date, -weekday(date));
  const christTheKing = addDays(firstSundayOfAdvent(year), -7);
  return 34 - daysBetween(sunday, christTheKing) / 7;
}

function ordinaryTime(date: string, easter: string): TimeDay {
  const day = inSeason('ordinary');
  const afterPentecost = daysBetween(addDays(easter, 49), date);
  const solemnity = (name: string) => solemnityOfTheLord(day(name, 3, 'white', true));
  if (afterPentecost === 7) return solemnity('Santíssima Trindade');
  if (afterPentecost === 11) return solemnity('Santíssimo Corpo e Sangue de Cristo');
  if (afterPentecost === 19) return solemnity('Sagrado Coração de Jesus');
  if (date === addDays(firstSundayOfAdvent(yearOf(date)), -7)) {
    return solemnity('Nosso Senhor Jesus Cristo, Rei do Universo');
  }
  const week = ordinaryWeek(date, easter);
  if (weekday(date) === 0) return day(`${week}º Domingo do Tempo Comum`, 6, 'green', true);
  return day(`${weekdayName(date)} da ${week}ª Semana do Tempo Comum`, 13, 'green', false);
}

export function properOfTime(date: string): TimeDay {
  const year = yearOf(date);
  const easter = easterSunday(year);
  if (date >= calendarDate(year, 12, 25) || date <= baptismOfTheLord(year)) {
    return christmasTime(date);
  }
  if (date >= firstSundayOfAdvent(year)) return adventTime(date);
  if (date >= addDays(easter, -46) && date < addDays(easter, -3)) return lentTime(date, easter);
  if (date >= addDays(easter, -3) && date < easter) return triduum(date, easter);
  if (date === easter) return easterSundayDay();
  if (date > easter && date <= addDays(easter, 49)) return easterTime(date, easter);
  return ordinaryTime(date, easter);
}

/**
 * Avisos do n. 7: onde estas solenidades não são dia santo de guarda, passam para um domingo.
 * Quando a Epifania transferida cai em 7 ou 8 de janeiro, o Missal leva o Batismo do Senhor
 * para a segunda-feira. Quais lugares fazem isso é dado do calendário particular, que ainda
 * não temos.
 */
export function sundayTransferNotice(date: string): string | undefined {
  const easter = easterSunday(yearOf(date));
  const since = daysBetween(easter, date);
  const [monthDay, sunday] = [date.slice(5), weekday(date) === 0];
  const celebratedHere = (name: string) =>
    `Onde ${name} não é dia santo de guarda, é celebração deste domingo.`;
  const movesAway = (name: string) => `Onde ${name} não é dia santo de guarda, passa para domingo.`;
  if (monthDay === '01-06') return sunday ? undefined : movesAway('a Epifania');
  if (weekday(date) === 1 && (monthDay === '01-08' || monthDay === '01-09')) {
    return 'Onde a Epifania passa para domingo, o Batismo do Senhor é celebrado nesta segunda-feira.';
  }
  if (sunday && monthDay >= '01-02' && monthDay <= '01-08') return celebratedHere('a Epifania');
  if (since === 39) return movesAway('a Ascensão');
  if (since === 42) return celebratedHere('a Ascensão');
  if (since === 60) return movesAway('Corpus Christi');
  if (since === 63) return celebratedHere('Corpus Christi');
  return undefined;
}
