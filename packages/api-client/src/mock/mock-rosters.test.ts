/** A demonstração segue o servidor na escala (BR59). */
import { describe, expect, it } from 'vitest';
import type { Roster } from '../ports';
import { createMockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { events, users, ministries } = MOCK_IDS;
const NOW = new Date('2026-12-01T12:00:00.000Z');
const voice = { functions: ['voice'], customFunctions: [] } as const;

async function signedIn(userId: string) {
  const mock = createMockApiClient({ latencyMs: 0, now: () => NOW });
  await mock.controls.signInAs(userId);
  return { ...mock, rosters: mock.client.rosters };
}

const entryOf = (roster: Roster, userId: string) =>
  roster.entries.find((entry) => entry.userId === userId);

describe('the roster of the demonstration', () => {
  it('starts with someone going, someone who cannot and someone who did not answer', async () => {
    const { rosters } = await signedIn(users.ana);

    const { entries } = await rosters.get(events.sundayMass);

    expect(entries.map(({ displayName, answer }) => [displayName, answer])).toEqual([
      ['Ana Ribeiro', 'going'],
      ['Bruno Lima', 'pending'],
      ['Carla Souza', 'not_going'],
    ]);
  });

  it('shows the reason only to who manages events and to the person', async () => {
    const { rosters, controls } = await signedIn(users.ana);
    const reason = async () => entryOf(await rosters.get(events.sundayMass), users.carla)?.reason;

    expect(await reason()).toBe('Estarei viajando.');
    await controls.signInAs(users.carla);
    expect(await reason()).toBe('Estarei viajando.');
    await controls.signInAs(users.bruno);
    expect(await reason()).toBeNull();
  });

  it('is changed by who manages events, with people of the ministry', async () => {
    const { rosters, controls } = await signedIn(users.ana);

    const added = await rosters.assign(events.nextSundayMass, users.bruno, {
      functions: ['guitar'],
      customFunctions: ['Sanfona'],
    });
    expect(entryOf(added, users.bruno)).toMatchObject({ answer: 'pending' });
    expect(added.usedFunctions).toContain('Sanfona');
    const own = await rosters.assign(events.nextSundayMass, users.ana, voice);
    expect(entryOf(own, users.ana)).toMatchObject({ answer: 'going' });
    expect(
      entryOf(await rosters.remove(events.nextSundayMass, users.bruno), users.bruno),
    ).toBeUndefined();

    await expect(
      rosters.assign(events.nextSundayMass, users.bruno, { functions: [], customFunctions: [] }),
    ).rejects.toMatchObject({ kind: 'validation', message: 'roster-function-required' });
    await expect(rosters.assign(events.nextSundayMass, 'stranger', voice)).rejects.toMatchObject({
      message: 'not-a-member',
    });
    await expect(rosters.assign(events.cancelledMass, users.bruno, voice)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'event-cancelled',
    });
    await controls.signInAs(users.bruno);
    await expect(rosters.assign(events.sundayMass, users.bruno, voice)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('waits for the answer of the person, who may change it', async () => {
    const { rosters } = await signedIn(users.bruno);
    const pending = async () => (await rosters.pending()).map(({ event }) => event.id);
    expect(await pending()).toEqual([events.sundayMass]);

    const declined = await rosters.answer(events.sundayMass, {
      answer: 'not_going',
      reason: ' Viagem ',
    });
    expect(entryOf(declined, users.bruno)).toMatchObject({ reason: 'Viagem' });
    expect(await pending()).toEqual([]);
    const going = await rosters.answer(events.sundayMass, { answer: 'going' });
    expect(entryOf(going, users.bruno)).toMatchObject({ answer: 'going', reason: null });
    await expect(rosters.answer(events.nextSundayMass, { answer: 'going' })).rejects.toMatchObject({
      kind: 'not_found',
      message: 'not-on-roster',
    });
  });

  it('takes no answer after the event started', async () => {
    let now = NOW;
    const mock = createMockApiClient({ latencyMs: 0, now: () => now });
    await mock.controls.signInAs(users.bruno);
    const { startsAt } = await mock.client.events.get(events.sundayMass);
    now = new Date(startsAt);

    await expect(
      mock.client.rosters.answer(events.sundayMass, { answer: 'going' }),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'event-started' });
    expect(await mock.client.rosters.pending()).toEqual([]);
  });

  it('keeps an occurrence with someone on the roster when the repetition ends', async () => {
    const { client, rosters } = await signedIn(users.ana);
    const { recurrence, firstOccurrence } = await client.recurrences.create({
      ministryId: ministries.parish,
      type: 'rehearsal',
      title: 'Ensaio que se repete',
      location: 'Salão',
      timezone: 'America/Sao_Paulo',
      startTime: '19:00',
      rule: {
        startsOn: '2026-12-10',
        pattern: { frequency: 'daily', interval: 1 },
        end: { kind: 'count', count: 3 },
      },
    });
    await rosters.assign(firstOccurrence.id, users.bruno, voice);

    const { releasedCount } = await client.recurrences.end(
      recurrence.id,
      '2026-12-10',
      recurrence.version,
    );

    expect(releasedCount).toBe(1);
    expect((await rosters.get(firstOccurrence.id)).entries).toHaveLength(1);
  });

  it('starts empty for who left the ministry and came back', async () => {
    let now = NOW;
    const { client, controls } = createMockApiClient({ latencyMs: 0, now: () => now });
    const { rosters } = client;
    await controls.signInAs(users.ana);
    expect(entryOf(await rosters.get(events.sundayMass), users.carla)?.reason).toBeTruthy();
    const { members, roles } = await client.ministries.get(ministries.parish);
    const carla = members.find(({ userId }) => userId === users.carla);
    if (!carla) throw new Error('Carla participa do ministério de exemplo.');

    await client.ministries.applyChange(ministries.parish, {
      kind: 'revoke-member',
      memberId: carla.id,
    });
    // Só um convite gerado depois da saída vale para quem saiu (BR13).
    now = new Date(NOW.getTime() + 60_000);
    const roleId = roles.find(({ id }) => id === carla.roleId)?.id ?? '';
    const { code } = await client.ministries.createInvitation(ministries.parish, roleId);
    await controls.signInAs(users.carla);
    await client.ministries.acceptInvitation(code);

    const { entries } = await rosters.get(events.sundayMass);
    expect(entries.map(({ userId }) => userId).sort()).toEqual([users.ana, users.bruno].sort());
  });

  it('asks everyone again when the date changes, but not who changed it', async () => {
    const { client, rosters } = await signedIn(users.ana);
    const event = await client.events.get(events.sundayMass);

    await client.events.update(
      event.id,
      { ...event, startsAt: '2026-12-05T13:00:00.000Z' },
      event.version,
    );

    const changed = await rosters.get(event.id);
    expect(entryOf(changed, users.ana)?.answer).toBe('going');
    expect(entryOf(changed, users.bruno)?.answer).toBe('pending');
    expect(entryOf(changed, users.carla)).toMatchObject({ answer: 'pending', reason: null });
  });

  it('does not go along when the event moves to another ministry', async () => {
    const { client, rosters } = await signedIn(users.ana);
    const event = await client.events.create({
      ministryId: ministries.parish,
      type: 'mass',
      title: 'Missa das 18h',
      startsAt: '2026-12-20T21:00:00.000Z',
      endDate: null,
      endTime: null,
      timezone: 'America/Sao_Paulo',
      location: 'Matriz',
    });
    await rosters.assign(event.id, users.ana, voice);
    const destination = await client.ministries.create({ name: 'Coro de destino' });

    await client.events.transfer(event.id, destination.id, event.version);

    expect((await rosters.get(event.id)).entries).toEqual([]);
  });
});
