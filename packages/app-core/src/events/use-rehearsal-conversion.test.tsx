import { createMockApiClient, MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { MinistryEvent, SetlistDraft } from '@missa/domain';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWrapper, TEST_NOW } from '../test/wrapper';
import { conversionValues } from './event-draft';
import { preparedEventType } from './prepared-event';
import { useEventSubmission } from './use-event-submission';
import { useRehearsalConversion } from './use-rehearsal-conversion';

const { ministries, users } = MOCK_IDS;
const mass: SetlistDraft = { momentsType: 'mass', moments: ['entrance'], items: [] };

async function rehearsalWith(draft: SetlistDraft, more: object = {}) {
  const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
  await mock.controls.signInAs(users.ana);
  const event = await mock.client.events.create({
    ministryId: ministries.parish,
    type: 'rehearsal',
    title: 'Ensaio de exemplo',
    startsAt: '2027-01-08T22:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Salão (fictício)',
    ...more,
  });
  await mock.client.setlists.saveDraft(event.id, draft, 1);
  return { mock, event };
}

const open = (mock: MockApiClient, eventId: string) =>
  renderHook(() => useRehearsalConversion(eventId), { wrapper: renderWrapper(mock) });

describe('useRehearsalConversion (BR77)', () => {
  it('opens the rehearsal to become what its saved moments say', async () => {
    const { mock, event } = await rehearsalWith(mass);

    const { result } = open(mock, event.id);

    await waitFor(() => expect(result.current).toMatchObject({ state: 'ready', type: 'mass' }));
    expect(result.current).toMatchObject({ event, guestCount: 0 });
  });

  it('says why it cannot, and what it would become, so that another event is offered', async () => {
    const several = await rehearsalWith(mass, {
      otherDates: [{ startsAt: '2027-01-15T22:00:00.000Z', endDate: null, endTime: null }],
    });
    const started = await rehearsalWith(mass, { startsAt: '2026-11-29T22:00:00.000Z' });

    const first = open(several.mock, several.event.id);
    const second = open(started.mock, started.event.id);

    await waitFor(() =>
      expect(first.result.current).toMatchObject({
        state: 'blocked',
        reason: 'rehearsal-has-dates',
        type: 'mass',
      }),
    );
    await waitFor(() =>
      expect(second.result.current).toMatchObject({
        state: 'blocked',
        reason: 'rehearsal-started',
      }),
    );
  });

  it('has nothing to offer in a free list', async () => {
    const { mock, event } = await rehearsalWith({ items: [] });

    const { result } = open(mock, event.id);

    await waitFor(() => expect(result.current).toMatchObject({ state: 'without-moments' }));
  });

  it('is only for who manages events', async () => {
    const { mock, event } = await rehearsalWith(mass);
    await mock.controls.signInAs(users.bruno);

    const { result } = open(mock, event.id);

    await waitFor(() => expect(result.current.state).toBe('forbidden'));
  });
});

describe('sending the conversion', () => {
  it('saves the event as the mass and leaves the old setlist behind', async () => {
    const { mock, event } = await rehearsalWith(mass);
    const { result } = renderHook(() => useEventSubmission({ kind: 'conversion', event }), {
      wrapper: renderWrapper(mock),
    });

    let saved: MinistryEvent | null = null;
    await act(async () => {
      saved = await result.current.submit(conversionValues(event, 'mass'));
    });

    expect(saved).toMatchObject({ id: event.id, type: 'mass', startsAt: event.startsAt });
  });

  it('keeps the form open until the screen leaves, without a word about the old rehearsal', async () => {
    const { mock, event } = await rehearsalWith(mass);
    const states = new Set<string>();
    const { result } = renderHook(
      () => {
        const conversion = useRehearsalConversion(event.id);
        states.add(conversion.state);
        return useEventSubmission({ kind: 'conversion', event });
      },
      { wrapper: renderWrapper(mock) },
    );
    await waitFor(() => expect([...states]).toEqual(['loading', 'ready']));

    await act(async () => {
      await result.current.submit(conversionValues(event, 'mass'));
    });

    expect((await mock.client.events.get(event.id)).type).toBe('mass');
    expect([...states]).toEqual(['loading', 'ready']);
  });

  it('asks for the end of a retreat before sending', async () => {
    const { mock, event } = await rehearsalWith({
      ...mass,
      momentsType: 'retreat',
      moments: ['A'],
    });
    const { result } = renderHook(() => useEventSubmission({ kind: 'conversion', event }), {
      wrapper: renderWrapper(mock),
    });

    await act(async () => {
      await result.current.submit(conversionValues(event, 'retreat'));
    });

    expect(Object.keys(result.current.errors)).toEqual(['endDate', 'endTime']);
    expect((await mock.client.events.get(event.id)).type).toBe('rehearsal');
  });
});

describe('the event a rehearsal prepares', () => {
  const rehearsal = { type: 'rehearsal' } as const;
  const published = {
    id: 'r1',
    number: 1,
    items: [],
    momentsType: 'wedding' as const,
    publishedAt: TEST_NOW,
    publishedBy: 'u1',
  };

  it('comes from the saved draft or, for who does not see it, from the publication', () => {
    const seen = { canEdit: true, draft: mass, published };
    expect(preparedEventType(rehearsal, seen)).toBe('mass');
    expect(preparedEventType(rehearsal, { ...seen, draft: { items: [] } })).toBeNull();
    const unseen = { canEdit: false, draft: { items: [] }, published };
    expect(preparedEventType(rehearsal, unseen)).toBe('wedding');
    expect(preparedEventType({ type: 'mass' }, seen)).toBeNull();
    expect(preparedEventType(rehearsal, undefined)).toBeNull();
  });
});
