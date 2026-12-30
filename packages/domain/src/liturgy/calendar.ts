/**
 * Calendário calculado no próprio app (ADR-023): o Romano Geral e, quando pedido, o do Brasil.
 * Não é fonte revisada nem traz calendário de diocese, e se identifica assim em cada dia.
 */
import { BRAZILIAN_CELEBRATIONS, brazilianDate } from './brazil';
import { addDays, calendarDate, daysBetween, weekday, yearOf } from './calendar-date';
import { easterSunday } from './easter';
import { byPrecedence, type Celebration } from './precedence';
import { properOfTime, sundayCycle, sundayTransferNotice } from './proper-of-time';
import { ANNUNCIATION, FIXED_CELEBRATIONS, type FixedCelebration } from './sanctoral';
import type {
  CalendarRegion,
  EveningMass,
  LiturgicalDay,
  LiturgicalSource,
  LiturgyRef,
} from './types';

export const COMPUTED_CALENDAR_SOURCE: LiturgicalSource = {
  name: 'Calendário Romano Geral, calculado',
  version: 'calculo-1',
  isMock: false,
  reviewed: false,
};

/** Só vai para as telas depois de conferido contra o Diretório da CNBB (DEM-005, DEM-017). */
export const BRAZILIAN_CALENDAR_SOURCE: LiturgicalSource = {
  name: 'Calendário do Brasil, calculado',
  version: 'calculo-br-1',
  isMock: false,
  reviewed: false,
};

const SOURCES: Readonly<Record<CalendarRegion, LiturgicalSource>> = {
  geral: COMPUTED_CALENDAR_SOURCE,
  BR: BRAZILIAN_CALENDAR_SOURCE,
};

const FIXED: Readonly<Record<CalendarRegion, readonly FixedCelebration[]>> = {
  geral: FIXED_CELEBRATIONS,
  BR: [...FIXED_CELEBRATIONS, ...BRAZILIAN_CELEBRATIONS],
};

/** As normas em uso valem desde 1970; o limite de cima evita cálculos sem sentido. */
export const isWithinComputedCalendar = (date: string): boolean => date >= '1970' && date < '2101';

/** A data própria da celebração, antes de saber se está impedida. */
function ownDate(celebration: FixedCelebration, year: number, region: CalendarRegion): string {
  const [month, day] = celebration.monthDay.split('-').map(Number);
  const date = calendarDate(year, month ?? 1, day ?? 1);
  return region === 'BR' ? brazilianDate(celebration, date) : date;
}

const fixedOn = (date: string, region: CalendarRegion) =>
  FIXED[region].filter((each) => ownDate(each, yearOf(date), region) === date);

/** Dia que recebe uma solenidade transferida: nada dos números 1 a 8 da Tabela (n. 60). */
const isFree = (date: string, region: CalendarRegion) =>
  properOfTime(date, region).precedence > 8 &&
  fixedOn(date, region).every((each) => each.precedence > 8);

const isImpeded = (solemnity: FixedCelebration, date: string, region: CalendarRegion) => {
  const time = properOfTime(date, region);
  return time.precedence <= 3 && byPrecedence(time, solemnity) < 0;
};

/** O dia livre mais perto; à mesma distância, o anterior. */
function closestFreeDay(date: string, region: CalendarRegion): string {
  for (let distance = 1; ; distance += 1) {
    const found = [addDays(date, -distance), addDays(date, distance)].find((each) =>
      isFree(each, region),
    );
    if (found) return found;
  }
}

/** Em que data a solenidade é celebrada naquele ano (nn. 5, 56 e 60). */
function celebrationDate(
  solemnity: FixedCelebration,
  year: number,
  region: CalendarRegion,
): string {
  const date = ownDate(solemnity, year, region);
  if (!isImpeded(solemnity, date, region)) return date;
  const easter = easterSunday(year);
  const fromEaster = daysBetween(easter, date);
  if (solemnity === ANNUNCIATION && fromEaster >= -7 && fromEaster <= 7) return addDays(easter, 8);
  const { season } = properOfTime(date, region);
  const followsOnMonday =
    weekday(date) === 0 && (season === 'advent' || season === 'lent') && fromEaster !== -7;
  return followsOnMonday ? addDays(date, 1) : closestFreeDay(date, region);
}

/** As solenidades de data fixa nas datas em que são celebradas no ano. */
function solemnitiesOf(
  year: number,
  region: CalendarRegion,
): ReadonlyMap<string, FixedCelebration> {
  return new Map(
    FIXED[region]
      .filter((each) => each.transferable)
      .map((each) => [celebrationDate(each, year, region), each]),
  );
}

type Solemnities = ReadonlyMap<string, FixedCelebration>;

/** O que prevalece na data, e o tempo litúrgico em que ela está. */
function celebratedOn(date: string, solemnities: Solemnities, region: CalendarRegion) {
  const time = properOfTime(date, region);
  const solemnity = solemnities.get(date);
  const candidates: Celebration[] = [
    time,
    ...(solemnity ? [solemnity] : []),
    ...fixedOn(date, region).filter((each) => !each.transferable),
  ];
  const [winner = time] = candidates.sort(byPrecedence);
  return { winner, season: time.season };
}

/** O código da liturgia, com o ano quando as leituras mudam com ele. */
function liturgyOf(date: string, { id, byCycle }: Celebration): { liturgy?: LiturgyRef } {
  if (!id) return {};
  return { liturgy: { celebration: id, cycle: byCycle ? sundayCycle(date) : null } };
}

/**
 * Domingos e solenidades começam na tarde anterior (n. 3). A noite continua sendo do próprio
 * dia se a celebração dele vier à frente da seguinte, ou empatar sendo solenidade (n. 61).
 */
function eveningOf(
  date: string,
  today: Celebration,
  solemnities: Solemnities,
  region: CalendarRegion,
): EveningMass | undefined {
  const next = addDays(date, 1);
  const { winner, season } = celebratedOn(
    next,
    yearOf(next) === yearOf(date) ? solemnities : solemnitiesOf(yearOf(next), region),
    region,
  );
  const startsToday = weekday(next) === 0 || winner.solemnity === true;
  const order = byPrecedence(winner, today);
  const keptByToday = order > 0 || (order === 0 && today.solemnity === true);
  if (!startsToday || keptByToday) return undefined;
  return {
    celebration: winner.name,
    season,
    color: winner.color,
    gloria: winner.gloria,
    ...liturgyOf(next, winner),
  };
}

/** O calendário do Brasil já fez as transferências: não há o que avisar. */
const transferNotice = (date: string, region: CalendarRegion) =>
  region === 'geral' ? sundayTransferNotice(date) : undefined;

/** Numa quinta ou outro dia de semana, a solenidade avisada pode ser a que passa a domingo. */
function eveningNotice(date: string, { celebration }: EveningMass, region: CalendarRegion): string {
  const next = addDays(date, 1);
  const movable = weekday(next) !== 0 && transferNotice(next, region) !== undefined;
  const caveat = movable ? ' Isso não vale onde a celebração passa para domingo.' : '';
  return `À noite, a Missa já é de: ${celebration}.${caveat}`;
}

function dayOf(date: string, solemnities: Solemnities, region: CalendarRegion): LiturgicalDay {
  const { winner, season } = celebratedOn(date, solemnities, region);
  const evening = eveningOf(date, winner, solemnities, region);
  const notices = [
    transferNotice(date, region),
    evening && eveningNotice(date, evening, region),
  ].filter(Boolean);
  return {
    date,
    region,
    celebration: winner.name,
    season,
    color: winner.color,
    gloria: winner.gloria,
    ...liturgyOf(date, winner),
    source: SOURCES[region],
    ...(notices.length > 0 ? { notice: notices.join(' ') } : {}),
    ...(evening ? { evening } : {}),
  };
}

export function computeLiturgicalDay(
  date: string,
  region: CalendarRegion = 'geral',
): LiturgicalDay {
  return dayOf(date, solemnitiesOf(yearOf(date), region), region);
}

/** `month` de 1 a 12. */
export function computeLiturgicalMonth(
  year: number,
  month: number,
  region: CalendarRegion = 'geral',
): LiturgicalDay[] {
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const solemnities = solemnitiesOf(year, region);
  return Array.from({ length }, (_, index) =>
    dayOf(calendarDate(year, month, index + 1), solemnities, region),
  );
}
