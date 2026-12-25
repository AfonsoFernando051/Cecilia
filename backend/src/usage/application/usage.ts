import type { UsageReport, UsageWeek } from '@missa/api-client';
import { addDays, localDateOf, mondayOf } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import type { UsageSources } from './ports';

const WEEKS = 12;
/** O número que diz se o app entrou na rotina: publicou em 3 das últimas 4 semanas inteiras. */
const REGULAR = { weeks: 3, outOf: 4 };
/** A semana é a mesma para todos, onde quer que o evento aconteça. */
const TIMEZONE = 'America/Sao_Paulo';

interface Act {
  readonly accountId: string;
  readonly at: string;
}

const weekOf = (instant: string) => mondayOf(localDateOf(instant, TIMEZONE));

/** Com a semana de cada item já calculada: a conta de fuso é cara para repetir por semana. */
const dated = <Item extends { readonly at: string }>(items: readonly Item[]) =>
  items.map((item) => ({ ...item, week: weekOf(item.at) }));

const inWeek = <Item extends { readonly week: string }>(items: readonly Item[], startsOn: string) =>
  items.filter(({ week }) => week === startsOn);

const distinct = (values: readonly (string | undefined)[]) =>
  new Set(values.filter((value) => value !== undefined)).size;

/** O ato mais antigo de cada conta. */
function firstOfEach<Item extends Act>(acts: readonly Item[]): Item[] {
  const first = new Map<string, Item>();
  for (const act of acts) {
    const known = first.get(act.accountId);
    if (!known || Date.parse(act.at) < Date.parse(known.at)) first.set(act.accountId, act);
  }
  return [...first.values()];
}

/** Quanto o Cecília é usado, em contagens: nunca quem, nem o quê (BR57). */
export class Usage {
  constructor(
    private readonly sources: UsageSources,
    private readonly clock: Clock,
  ) {}

  async report(): Promise<UsageReport> {
    const facts = await this.factsWithoutTheTeam();
    const current = weekOf(this.clock.now().toISOString());
    const mondays = Array.from({ length: WEEKS }, (_, index) => addDays(current, -7 * index));
    // A semana atual fica fora: numa segunda-feira, ninguém seria regular.
    const complete = mondays.slice(1, 1 + REGULAR.outOf);
    const weeksPublishedBy = (ministryId: string) =>
      complete.filter((startsOn) =>
        inWeek(facts.publications, startsOn).some((it) => it.ministryId === ministryId),
      ).length;

    return {
      accounts: facts.signUps.length,
      ministries: facts.ministryIds.size,
      regularMinistries: [...facts.ministryIds].filter(
        (ministryId) => weeksPublishedBy(ministryId) >= REGULAR.weeks,
      ).length,
      weeks: mondays.map((startsOn): UsageWeek => {
        const publications = inWeek(facts.publications, startsOn);
        const entriesKnown =
          facts.entriesKnownSince !== null && startsOn >= weekOf(facts.entriesKnownSince);
        return {
          startsOn,
          signUps: inWeek(facts.datedSignUps, startsOn).length,
          firstEvents: inWeek(facts.firstEvents, startsOn).length,
          eventsCreated: inWeek(facts.creations, startsOn).length,
          setlistsPublished: distinct(publications.map(({ eventId }) => eventId)),
          activeMinistries: distinct(publications.map(({ ministryId }) => ministryId)),
          invitationsCreated: inWeek(facts.invitations, startsOn).length,
          ministryEntries: entriesKnown ? inWeek(facts.entries, startsOn).length : null,
        };
      }),
    };
  }

  private async factsWithoutTheTeam() {
    const { accounts, ministries, events, setlists } = this.sources;
    const team = await accounts.teamAccountIds();
    const outsiders = <Item extends { readonly accountId: string }>(items: readonly Item[]) =>
      items.filter(({ accountId }) => !team.has(accountId));

    const signUps = outsiders(await accounts.signUps());
    const creations = dated(outsiders(await events.creations()));
    const published = outsiders(await setlists.publications());
    const ministryIds = new Set(
      outsiders(await ministries.groupMembers()).map(({ ministryId }) => ministryId),
    );
    const ministryOf = await events.ministriesOf(published.map(({ eventId }) => eventId));

    return {
      signUps,
      datedSignUps: dated(
        signUps.flatMap(({ accountId, at }) => (at === null ? [] : { accountId, at })),
      ),
      creations,
      firstEvents: firstOfEach(creations),
      publications: dated(published).map((publication) => {
        const ministryId = ministryOf.get(publication.eventId);
        const inGroup = ministryId !== undefined && ministryIds.has(ministryId);
        // Sem ministério: a publicação é do espaço pessoal.
        return { ...publication, ministryId: inGroup ? ministryId : undefined };
      }),
      ministryIds,
      invitations: dated(outsiders(await ministries.invitations())),
      entries: dated(outsiders(await ministries.entries())),
      entriesKnownSince: await ministries.entriesKnownSince(),
    };
  }
}
