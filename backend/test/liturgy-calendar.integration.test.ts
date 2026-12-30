/** Calendário calculado servido pela API (ADR-023). */
import type { LiturgicalDay } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

let api: Harness;
let token: string;

beforeAll(async () => {
  api = await startHarness();
  token = await api.signToken('calendar-reader');
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const get = (path: string, session: string | undefined = token) =>
  api.request(`/liturgy/${path}`, session);

describe('the liturgical day', () => {
  it('is computed for the date and says it was not reviewed', async () => {
    const response = await get('days/2026-12-13');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      date: '2026-12-13',
      region: 'BR',
      celebration: '3º Domingo do Advento',
      season: 'advent',
      color: 'rose',
      gloria: false,
      liturgy: { celebration: 'advent-3', cycle: 'B' },
      source: {
        name: 'Calendário do Brasil, calculado',
        version: 'calculo-br-1',
        isMock: false,
        reviewed: false,
      },
    });
  });

  it('says when the evening Mass already belongs to the next day', async () => {
    const response = await get('days/2026-12-24');

    expect(await response.json()).toMatchObject({
      gloria: false,
      evening: {
        celebration: 'Natal do Senhor',
        season: 'christmas',
        gloria: true,
        liturgy: { celebration: 'christmas', cycle: null },
      },
    });
  });

  it('follows the transfers of Brazil, on the day and in the month', async () => {
    const epiphany = {
      celebration: 'Epifania do Senhor',
      liturgy: { celebration: 'epiphany', cycle: null },
    };

    expect(await (await get('days/2027-01-03')).json()).toMatchObject(epiphany);
    const january = (await (await get('months/2027-01')).json()) as LiturgicalDay[];
    expect(january[2]).toMatchObject(epiphany);
  });

  it('comes for every day of a month', async () => {
    const response = await get('months/2027-02');

    const days = (await response.json()) as LiturgicalDay[];
    expect(days.map((day) => day.date)).toHaveLength(28);
    expect(days[9]).toMatchObject({ date: '2027-02-10', celebration: 'Quarta-feira de Cinzas' });
  });

  it.each([
    'days/2027-02-30',
    'days/10-01-2027',
    'days/1969-12-31',
    'suggestions?date=2027-02-30&moment=entrance',
    'days/2101-01-01',
    'months/2027-13',
    'months/2027-1',
    'months/1969-12',
  ])('refuses %s', async (path) => {
    expect((await get(path)).status).toBe(400);
  });

  it('still answers suggestions for a date outside the computed years', async () => {
    expect((await get('suggestions?date=2207-05-01&moment=entrance')).status).toBe(200);
  });

  it('requires a session', async () => {
    expect((await api.request('/liturgy/days/2027-01-10')).status).toBe(401);
    expect((await api.request('/liturgy/months/2027-01')).status).toBe(401);
  });
});
