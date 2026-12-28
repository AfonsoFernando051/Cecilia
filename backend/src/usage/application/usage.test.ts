import { describe, expect, it } from 'vitest';
import { FixedClock } from '../../kernel/application/fakes';
import { Usage } from './usage';

type At = { accountId: string; at: string };

interface Facts {
  team?: string[];
  signUps?: Array<{ accountId: string; at: string | null }>;
  members?: Array<{ ministryId: string; accountId: string }>;
  invitations?: At[];
  entries?: At[];
  entriesKnownSince?: string | null;
  creations?: At[];
  publications?: Array<At & { eventId: string }>;
  eventMinistries?: Record<string, string>;
}

/** Sexta-feira, 25/12/2026, 10h em São Paulo: a semana começou em 21/12. */
const NOW = new Date('2026-12-25T13:00:00Z');

const reportOf = (facts: Facts) =>
  new Usage(
    {
      accounts: {
        signUps: async () => facts.signUps ?? [],
        teamAccountIds: async () => new Set(facts.team ?? []),
      },
      ministries: {
        groupMembers: async () => facts.members ?? [],
        invitations: async () => facts.invitations ?? [],
        entries: async () => facts.entries ?? [],
        entriesKnownSince: async () => facts.entriesKnownSince ?? null,
      },
      events: {
        creations: async () => facts.creations ?? [],
        ministriesOf: async () => new Map(Object.entries(facts.eventMinistries ?? {})),
      },
      setlists: { publications: async () => facts.publications ?? [] },
    },
    new FixedClock(NOW),
  ).report();

const weekOf = async (facts: Facts, startsOn: string) => {
  const found = (await reportOf(facts)).weeks.find((week) => week.startsOn === startsOn);
  if (!found) throw new Error(`Semana fora do relatório: ${startsOn}`);
  return found;
};

describe('Usage', () => {
  it('tells the last twelve weeks, from monday, the current one first', async () => {
    const { weeks } = await reportOf({});

    expect(weeks).toHaveLength(12);
    expect(weeks.slice(0, 2).map((week) => week.startsOn)).toEqual(['2026-12-21', '2026-12-14']);
    expect(weeks.at(-1)?.startsOn).toBe('2026-10-05');
  });

  it('counts by the week of São Paulo, not of UTC', async () => {
    // Domingo, 20/12, 22h30 em São Paulo; já é segunda em UTC.
    const facts = { creations: [{ accountId: 'ana', at: '2026-12-21T01:30:00Z' }] };

    expect((await weekOf(facts, '2026-12-14')).eventsCreated).toBe(1);
    expect((await weekOf(facts, '2026-12-21')).eventsCreated).toBe(0);
  });

  it('counts sign-ups, and leaves the accounts without a date only in the total', async () => {
    const facts = {
      signUps: [
        { accountId: 'ana', at: '2026-12-22T12:00:00Z' },
        { accountId: 'bia', at: null },
      ],
    };

    expect((await reportOf(facts)).accounts).toBe(2);
    expect((await weekOf(facts, '2026-12-21')).signUps).toBe(1);
  });

  it('counts the first event of an account once, even when it is older than the report', async () => {
    const facts = {
      creations: [
        { accountId: 'ana', at: '2026-12-22T12:00:00Z' },
        { accountId: 'ana', at: '2026-12-15T12:00:00Z' },
        { accountId: 'bia', at: '2026-12-22T12:00:00Z' },
        { accountId: 'bia', at: '2026-01-10T12:00:00Z' },
      ],
    };

    expect((await weekOf(facts, '2026-12-14')).firstEvents).toBe(1);
    expect((await weekOf(facts, '2026-12-21')).firstEvents).toBe(0);
    expect((await weekOf(facts, '2026-12-21')).eventsCreated).toBe(2);
  });

  it('counts a repertoire once a week, however many times it is published', async () => {
    const facts = {
      publications: [
        { eventId: 'missa', accountId: 'ana', at: '2026-12-22T12:00:00Z' },
        { eventId: 'missa', accountId: 'ana', at: '2026-12-23T12:00:00Z' },
        { eventId: 'ensaio', accountId: 'ana', at: '2026-12-23T12:00:00Z' },
      ],
      eventMinistries: { missa: 'coro', ensaio: 'espaço da Ana' },
      members: [{ ministryId: 'coro', accountId: 'ana' }],
    };

    const week = await weekOf(facts, '2026-12-21');
    expect(week.setlistsPublished).toBe(2);
    // O espaço pessoal publica, mas não é um ministério.
    expect(week.activeMinistries).toBe(1);
  });

  it('calls regular the ministry that published in three of the last four whole weeks', async () => {
    const published = (ministry: string, days: string[]) =>
      days.map((day) => ({ eventId: ministry, accountId: 'ana', at: `${day}T12:00:00Z` }));
    const facts = {
      publications: [
        // Semanas de 14/12, 07/12 e 30/11.
        ...published('constante', ['2026-12-15', '2026-12-08', '2026-12-01']),
        // Duas semanas inteiras e a atual, que ainda não terminou.
        ...published('novo', ['2026-12-22', '2026-12-15', '2026-12-08']),
        // A quinta semana para trás não conta.
        ...published('antigo', ['2026-12-01', '2026-11-24', '2026-11-17']),
      ],
      eventMinistries: { constante: 'constante', novo: 'novo', antigo: 'antigo' },
      members: ['constante', 'novo', 'antigo'].map((ministryId) => ({
        ministryId,
        accountId: 'ana',
      })),
    };

    const report = await reportOf(facts);

    expect(report.regularMinistries).toBe(1);
    expect(report.ministries).toBe(3);
  });

  it('leaves out what the team and the test accounts do', async () => {
    const at = '2026-12-22T12:00:00Z';
    const facts = {
      team: ['equipe'],
      signUps: [{ accountId: 'equipe', at }],
      creations: [{ accountId: 'equipe', at }],
      invitations: [{ accountId: 'equipe', at }],
      entries: [{ accountId: 'equipe', at }],
      entriesKnownSince: '2026-12-01T00:00:00Z',
      publications: [{ eventId: 'missa', accountId: 'equipe', at }],
      eventMinistries: { missa: 'coro' },
      members: [
        { ministryId: 'coro', accountId: 'equipe' },
        { ministryId: 'coral', accountId: 'equipe' },
        { ministryId: 'coral', accountId: 'ana' },
      ],
    };

    expect(await weekOf(facts, '2026-12-21')).toEqual({
      startsOn: '2026-12-21',
      signUps: 0,
      firstEvents: 0,
      eventsCreated: 0,
      setlistsPublished: 0,
      activeMinistries: 0,
      invitationsCreated: 0,
      ministryEntries: 0,
    });
    expect((await reportOf(facts)).accounts).toBe(0);
    // Só conta o ministério em que há alguém de fora da equipe.
    expect((await reportOf(facts)).ministries).toBe(1);
  });

  it('says the entries are unknown before they had a date, instead of zero', async () => {
    const facts = {
      entriesKnownSince: '2026-12-16T12:00:00Z',
      entries: [{ accountId: 'ana', at: '2026-12-22T12:00:00Z' }],
    };

    expect((await weekOf(facts, '2026-12-21')).ministryEntries).toBe(1);
    expect((await weekOf(facts, '2026-12-14')).ministryEntries).toBe(0);
    expect((await weekOf(facts, '2026-12-07')).ministryEntries).toBeNull();
    expect((await weekOf({}, '2026-12-21')).ministryEntries).toBeNull();
  });
});
