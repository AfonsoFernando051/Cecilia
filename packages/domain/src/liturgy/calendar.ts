/**
 * Calendário Romano Geral calculado no próprio app (ADR-023). Não é fonte revisada: não traz
 * calendário do Brasil ou de diocese, e se identifica assim em cada dia.
 */
import { addDays, calendarDate, daysBetween, weekday, yearOf } from './calendar-date';
import { easterSunday } from './easter';
import { byPrecedence, type Celebration } from './precedence';
import { properOfTime, sundayTransferNotice } from './proper-of-time';
import { ANNUNCIATION, FIXED_CELEBRATIONS, type FixedCelebration } from './sanctoral';
import type { EveningMass, LiturgicalDay, LiturgicalSource } from './types';

export const COMPUTED_CALENDAR_SOURCE: LiturgicalSource = {
  name: 'Calendário Romano Geral, calculado',
  version: 'calculo-1',
  isMock: false,
  reviewed: false,
};

const REGION = 'geral';

/** As normas em uso valem desde 1970; o limite de cima evita cálculos sem sentido. */
export const isWithinComputedCalendar = (date: string): boolean => date >= '1970' && date < '2101';

const fixedOn = (date: string) =>
  FIXED_CELEBRATIONS.filter((each) => each.monthDay === date.slice(5));

/** Dia que recebe uma solenidade transferida: nada dos números 1 a 8 da Tabela (n. 60). */
const isFree = (date: string) =>
  properOfTime(date).precedence > 8 && fixedOn(date).every((each) => each.precedence > 8);

const isImpeded = (solemnity: FixedCelebration, date: string) => {
  const time = properOfTime(date);
  return time.precedence <= 3 && byPrecedence(time, solemnity) < 0;
};

/** O dia livre mais perto; à mesma distância, o anterior. */
function closestFreeDay(date: string): string {
  for (let distance = 1; ; distance += 1) {
    const found = [addDays(date, -distance), addDays(date, distance)].find(isFree);
    if (found) return found;
  }
}

const ownDate = (celebration: FixedCelebration, year: number) => {
  const [month, day] = celebration.monthDay.split('-').map(Number);
  return calendarDate(year, month ?? 1, day ?? 1);
};

/** Em que data a solenidade é celebrada naquele ano (nn. 5, 56 e 60). */
function celebrationDate(solemnity: FixedCelebration, year: number): string {
  const date = ownDate(solemnity, year);
  if (!isImpeded(solemnity, date)) return date;
  const easter = easterSunday(year);
  const fromEaster = daysBetween(easter, date);
  if (solemnity === ANNUNCIATION && fromEaster >= -7 && fromEaster <= 7) return addDays(easter, 8);
  const { season } = properOfTime(date);
  const followsOnMonday =
    weekday(date) === 0 && (season === 'advent' || season === 'lent') && fromEaster !== -7;
  return followsOnMonday ? addDays(date, 1) : closestFreeDay(date);
}

/** As solenidades de data fixa nas datas em que são celebradas no ano. */
function solemnitiesOf(year: number): ReadonlyMap<string, FixedCelebration> {
  return new Map(
    FIXED_CELEBRATIONS.filter((each) => each.transferable).map((each) => [
      celebrationDate(each, year),
      each,
    ]),
  );
}

type Solemnities = ReadonlyMap<string, FixedCelebration>;

/** O que prevalece na data, e o tempo litúrgico em que ela está. */
function celebratedOn(date: string, solemnities: Solemnities) {
  const time = properOfTime(date);
  const solemnity = solemnities.get(date);
  const candidates: Celebration[] = [
    time,
    ...(solemnity ? [solemnity] : []),
    ...fixedOn(date).filter((each) => !each.transferable),
  ];
  const [winner = time] = candidates.sort(byPrecedence);
  return { winner, season: time.season };
}

/**
 * Domingos e solenidades começam na tarde anterior (n. 3). A noite continua sendo do próprio
 * dia se a celebração dele vier à frente da seguinte, ou empatar sendo solenidade (n. 61).
 */
function eveningOf(
  date: string,
  today: Celebration,
  solemnities: Solemnities,
): EveningMass | undefined {
  const next = addDays(date, 1);
  const { winner, season } = celebratedOn(
    next,
    yearOf(next) === yearOf(date) ? solemnities : solemnitiesOf(yearOf(next)),
  );
  const startsToday = weekday(next) === 0 || winner.solemnity === true;
  const order = byPrecedence(winner, today);
  const keptByToday = order > 0 || (order === 0 && today.solemnity === true);
  if (!startsToday || keptByToday) return undefined;
  return { celebration: winner.name, season, color: winner.color, gloria: winner.gloria };
}

/** Numa quinta ou outro dia de semana, a solenidade avisada pode ser a que passa a domingo. */
function eveningNotice(date: string, { celebration }: EveningMass): string {
  const next = addDays(date, 1);
  const movable = weekday(next) !== 0 && sundayTransferNotice(next) !== undefined;
  const caveat = movable ? ' Isso não vale onde a celebração passa para domingo.' : '';
  return `À noite, a Missa já é de: ${celebration}.${caveat}`;
}

function dayOf(date: string, solemnities: Solemnities): LiturgicalDay {
  const { winner, season } = celebratedOn(date, solemnities);
  const evening = eveningOf(date, winner, solemnities);
  const notices = [sundayTransferNotice(date), evening && eveningNotice(date, evening)].filter(
    Boolean,
  );
  return {
    date,
    region: REGION,
    celebration: winner.name,
    season,
    color: winner.color,
    gloria: winner.gloria,
    source: COMPUTED_CALENDAR_SOURCE,
    ...(notices.length > 0 ? { notice: notices.join(' ') } : {}),
    ...(evening ? { evening } : {}),
  };
}

export function computeLiturgicalDay(date: string): LiturgicalDay {
  return dayOf(date, solemnitiesOf(yearOf(date)));
}

/** `month` de 1 a 12. */
export function computeLiturgicalMonth(year: number, month: number): LiturgicalDay[] {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const solemnities = solemnitiesOf(year);
  return Array.from({ length }, (_, index) =>
    dayOf(calendarDate(year, month, index + 1), solemnities),
  );
}
