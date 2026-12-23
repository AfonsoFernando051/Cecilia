import type { SongSuggestion, SongDetail } from '@missa/api-client';
import type { CatalogSong, LiturgicalMoment } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { approve } from './approval-fixtures';
import { setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { moderator, versionOf } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

/** Envia uma música para o momento e, quando pedido, aprova. Cada teste usa o seu momento. */
async function song(title: string, moment: LiturgicalMoment, { approved = true } = {}) {
  const judge = await moderator();
  const author = await moderator();
  const response = await api.request('/songs/submissions', author.token, {
    body: {
      title,
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: [moment],
      themes: ['mass'],
    },
  });
  const created = (await response.json()) as CatalogSong;
  if (approved) {
    const version: SongDetail['latest'] = await versionOf(author.token, created.id);
    await api.request(`/moderation/submissions/${version.id}/decision`, judge.token, {
      body: approve(),
    });
  }
  return { judge, id: created.id };
}

const suggest = (token: string | undefined, query: string) =>
  api.request(`/liturgy/suggestions?${query}`, token);

async function suggestions(token: string, moment: LiturgicalMoment) {
  const response = await suggest(token, `date=2027-01-10&moment=${moment}`);
  expect(response.status).toBe(200);
  return (await response.json()) as SongSuggestion[];
}

describe('song suggestions', () => {
  it('suggests published songs for the moment, by title, up to five, saying why', async () => {
    for (const letter of ['F', 'B', 'D', 'A', 'E', 'C']) await song(`Salmo ${letter}`, 'psalm');
    const reader = await moderator();
    await api.database.query('UPDATE users SET is_moderator = false WHERE id = $1', [
      reader.userId,
    ]);

    const found = await suggestions(reader.token, 'psalm');

    expect(found.map((suggestion) => suggestion.song.title)).toEqual([
      'Salmo A',
      'Salmo B',
      'Salmo C',
      'Salmo D',
      'Salmo E',
    ]);
    expect(found.every((suggestion) => suggestion.reasons.join() === 'moment')).toBe(true);
    expect(found[0]?.song).not.toHaveProperty('submittedBy');
  });

  it('suggests a song marked for the Amen, which sits between the Holy and the Lamb of God', async () => {
    const { judge } = await song('Amém da oração eucarística', 'amen');

    const found = await suggestions(judge.token, 'amen');

    expect(found.map((suggestion) => suggestion.song.title)).toEqual([
      'Amém da oração eucarística',
    ]);
  });

  it('returns nothing when no published song fits, keeping manual search (BR09)', async () => {
    const { judge } = await song('Cordeiro pendente', 'lamb_of_god', { approved: false });

    expect(await suggestions(judge.token, 'lamb_of_god')).toEqual([]);
  });

  it('stops suggesting a song that was taken down', async () => {
    const { judge, id } = await song('Glória retirada', 'gloria');
    expect(await suggestions(judge.token, 'gloria')).toHaveLength(1);

    await api.request(`/moderation/songs/${id}/take-down`, judge.token, {
      body: { reason: 'Sem autorização' },
    });

    expect(await suggestions(judge.token, 'gloria')).toEqual([]);
  });

  it('takes the liturgical season of the date into account (RF13, DEM-018)', async () => {
    const { judge, id: advent } = await song('Comunhão do Advento', 'communion');
    const { id: lent } = await song('Comunhão da Quaresma', 'communion');
    for (const [id, season] of [
      [advent, 'advent'],
      [lent, 'lent'],
    ]) {
      await api.database.query('UPDATE songs SET seasons = ARRAY[$2] WHERE id = $1', [id, season]);
    }

    // 6 de dezembro de 2026 é o 2º domingo do Advento.
    const response = await suggest(judge.token, 'date=2026-12-06&moment=communion');

    const found = (await response.json()) as SongSuggestion[];
    expect(found.map(({ song, reasons }) => [song.title, reasons])).toEqual([
      ['Comunhão do Advento', ['moment', 'season']],
    ]);
  });

  it('validates the date and moment, and requires a session', async () => {
    const { token } = await moderator();

    for (const query of [
      'moment=psalm',
      'date=10/01/2027&moment=psalm',
      'date=2027-01-10&moment=recreio',
      'date=2027-01-10',
    ]) {
      expect((await suggest(token, query)).status, query).toBe(400);
    }
    expect((await suggest(undefined, 'date=2027-01-10&moment=psalm')).status).toBe(401);
  });
});
