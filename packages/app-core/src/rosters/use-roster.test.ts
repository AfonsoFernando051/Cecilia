import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { MinistryEvent } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useRoster } from './use-roster';
import { useRosterInvitations } from './use-roster-invitations';

const { events, users } = MOCK_IDS;

async function opened(
  eventId: string,
  userId: string = users.ana,
  prepare?: (mock: MockApiClient) => Promise<unknown>,
) {
  let event: MinistryEvent | undefined;
  const rendered = await renderCoreHook(
    () => ({
      roster: useRoster(event as MinistryEvent),
      invitations: useRosterInvitations(),
    }),
    {
      userId,
      setup: async (mock) => {
        await prepare?.(mock);
        event = await mock.client.events.get(eventId);
      },
    },
  );
  await waitFor(() => expect(rendered.result.current.roster.entries).not.toBeNull());
  await waitFor(() => expect(rendered.result.current.invitations.isLoading).toBe(false));
  return rendered;
}

describe('useRoster (BR59)', () => {
  it('counts the answers and tells the coordination what it can change', async () => {
    const { result } = await opened(events.sundayMass);

    await waitFor(() => expect(result.current.roster.canChange).toBe(true));
    expect(result.current.roster.summary).toBe('1 vai · 1 não vai · 1 sem resposta');
    expect(result.current.roster.own?.answer).toBe('going');
    expect(result.current.roster.canAnswer).toBe(true);
  });

  it('lets a musician only answer, and the answer leaves the waiting list', async () => {
    const { result } = await opened(events.sundayMass, users.bruno);
    expect(result.current.roster.canChange).toBe(false);
    await waitFor(() => expect(result.current.invitations.waiting).toHaveLength(1));

    await act(() => result.current.roster.answer({ answer: 'going' }));

    await waitFor(() => expect(result.current.roster.own?.answer).toBe('going'));
    await waitFor(() => expect(result.current.invitations.waiting).toEqual([]));
  });

  it('offers for the roster only who is not on it yet', async () => {
    const { result } = await opened(events.nextSundayMass);
    const names = () => result.current.roster.available.map(({ displayName }) => displayName);
    await waitFor(() => expect(names()).toEqual(['Ana Ribeiro', 'Bruno Lima', 'Carla Souza']));

    await act(() =>
      result.current.roster.assign(users.bruno, { functions: ['guitar'], customFunctions: [] }),
    );
    await waitFor(() => expect(names()).toEqual(['Ana Ribeiro', 'Carla Souza']));

    await act(() => result.current.roster.remove(users.bruno));
    await waitFor(() => expect(names()).toHaveLength(3));
  });

  it('says why the server refused, and shows what it has', async () => {
    const { result, mock } = await opened(events.sundayMass, users.bruno);
    await mock.controls.signInAs(users.ana);
    await mock.client.rosters.remove(events.sundayMass, users.bruno);
    await mock.controls.signInAs(users.bruno);

    let sent: boolean | undefined;
    await act(async () => {
      sent = await result.current.roster.answer({ answer: 'going' });
    });

    expect(sent).toBe(false);
    await waitFor(() =>
      expect(result.current.roster.failure).toBe('Você não está mais na escala deste evento.'),
    );
    await waitFor(() => expect(result.current.roster.own).toBeUndefined());
  });

  it('is closed in a cancelled event', async () => {
    const { result } = await opened(events.cancelledMass);

    expect(result.current.roster.canChange).toBe(false);
    expect(result.current.roster.canAnswer).toBe(false);
  });

  it('takes no answer after the event started', async () => {
    const { result } = await opened(events.sundayMass, users.bruno, async (mock) => {
      const event = await mock.client.events.get(events.sundayMass);
      await mock.controls.signInAs(users.ana);
      await mock.client.events.update(
        event.id,
        { ...event, startsAt: '2026-11-30T09:00:00.000Z' },
        event.version,
      );
      await mock.controls.signInAs(users.bruno);
    });

    expect(result.current.roster.own).toBeDefined();
    expect(result.current.roster.canAnswer).toBe(false);
  });
});
