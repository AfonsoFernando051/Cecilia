import type { ModerationCase, ModerationQueue, SongDetail } from '@missa/api-client';
import type { CatalogSong, SongVersion } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { approve } from './approval-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const approval = approve();
const rejection = { kind: 'reject', reason: 'Falta a autorização' };

async function moderator() {
  const found = await account();
  await api.database.query('UPDATE users SET is_moderator = true WHERE id = $1', [found.userId]);
  return found;
}

async function submitted(token: string, title = `Canção ${randomUUID()}`) {
  const response = await api.request('/songs/submissions', token, {
    body: {
      title,
      artists: ['Autor fictício'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: ['entrance'],
      themes: ['mass'],
    },
  });
  expect(response.status).toBe(201);
  return (await response.json()) as CatalogSong;
}

const detail = async (token: string, songId: string) =>
  (await (await api.request(`/songs/${songId}`, token)).json()) as SongDetail;

const decide = (token: string, versionId: string, decision: Record<string, unknown>) =>
  api.request(`/moderation/submissions/${versionId}/decision`, token, { body: decision });

const queue = async (token: string) => {
  const response = await api.request('/moderation/queue', token);
  expect(response.status).toBe(200);
  return (await response.json()) as ModerationQueue;
};

const takeDown = (token: string, songId: string, reason = 'Sem autorização') =>
  api.request(`/moderation/songs/${songId}/take-down`, token, { body: { reason } });

const dismiss = (token: string, songId: string, reason = 'Autorização conferida') =>
  api.request(`/moderation/songs/${songId}/dismiss-reports`, token, { body: { reason } });

const report = (token: string, songId: string) =>
  api.request(`/songs/${songId}/reports`, token, { body: { reason: 'Conferir' } });

/** Música enviada por uma conta e, quando pedido, já aprovada. */
async function songBy({ approved }: { approved: boolean }) {
  const author = await account();
  const judge = await moderator();
  const song = await submitted(author.token);
  const first = (await detail(author.token, song.id)).latest;
  if (approved) expect((await decide(judge.token, first.id, approval)).status).toBe(204);
  return { author, judge, song, first };
}

describe('principal songs and their versions (BR58)', () => {
  const setVersionOf = (token: string, songId: string, versionOf: Record<string, unknown> | null) =>
    api.request(`/moderation/songs/${songId}/version-of`, token, {
      method: 'PUT',
      body: { versionOf },
    });
  const others = async (token: string, songId: string) =>
    (await detail(token, songId)).otherVersions.map(({ songId: id, kind, principal }) => ({
      id,
      kind,
      principal,
    }));
  const publishedSong = async () => (await songBy({ approved: true })).song;

  it('associates a published song to another, audited, and both list each other', async () => {
    const judge = await moderator();
    const [main, version] = [await publishedSong(), await publishedSong()];

    const response = await setVersionOf(judge.token, version.id, {
      songId: main.id,
      kind: 'simplified',
    });

    expect(response.status).toBe(204);
    expect((await detail(judge.token, version.id)).song.versionOf).toEqual({
      kind: 'simplified',
      main: { id: main.id, title: main.title, artist: main.artist },
    });
    expect(await others(judge.token, main.id)).toEqual([
      { id: version.id, kind: 'simplified', principal: false },
    ]);
    expect(await others(judge.token, version.id)).toEqual([
      { id: main.id, kind: 'complete', principal: true },
    ]);
    const [record] = (await queue(judge.token)).history;
    expect(record).toMatchObject({ action: 'tags-changed', songId: version.id });
    expect(record?.note).toContain(main.title);
  });

  it('swaps the principal with a version, and makes a version principal again', async () => {
    const judge = await moderator();
    const [a, b, c] = [await publishedSong(), await publishedSong(), await publishedSong()];
    await setVersionOf(judge.token, b.id, { songId: a.id, kind: 'complete' });
    await setVersionOf(judge.token, c.id, { songId: b.id, kind: 'riff' });
    expect((await detail(judge.token, c.id)).song.versionOf?.main?.id).toBe(a.id);

    await setVersionOf(judge.token, a.id, { songId: b.id, kind: 'complete' });

    expect((await detail(judge.token, b.id)).song.versionOf).toBeUndefined();
    expect((await detail(judge.token, c.id)).song.versionOf).toMatchObject({
      kind: 'riff',
      main: { id: b.id },
    });
    expect((await setVersionOf(judge.token, c.id, null)).status).toBe(204);
    expect(await others(judge.token, c.id)).toEqual([]);
  });

  it('hides the principal taken down, and keeps its versions together', async () => {
    const judge = await moderator();
    const [main, b, c] = [await publishedSong(), await publishedSong(), await publishedSong()];
    for (const { id } of [b, c]) {
      await setVersionOf(judge.token, id, { songId: main.id, kind: 'complete' });
    }

    expect((await takeDown(judge.token, main.id)).status).toBe(204);

    expect((await detail(judge.token, b.id)).song.versionOf).toEqual({
      kind: 'complete',
      main: null,
    });
    expect((await others(judge.token, b.id)).map(({ id }) => id)).toEqual([c.id]);
  });

  it('refuses the song itself, one that is not published, and who does not moderate', async () => {
    const { author, judge, song } = await songBy({ approved: true });
    const { song: pending } = await songBy({ approved: false });

    for (const songId of [song.id, pending.id, randomUUID()]) {
      const response = await setVersionOf(judge.token, song.id, { songId, kind: 'complete' });
      expect(response.status).toBe(400);
    }
    expect((await setVersionOf(author.token, song.id, null)).status).toBe(403);
  });

  it('never makes a version of a version, even with decisions at the same time', async () => {
    const judge = await moderator();
    const [a, b, c] = [await publishedSong(), await publishedSong(), await publishedSong()];

    const responses = await Promise.all([
      setVersionOf(judge.token, a.id, { songId: b.id, kind: 'complete' }),
      setVersionOf(judge.token, b.id, { songId: c.id, kind: 'complete' }),
      setVersionOf(judge.token, c.id, { songId: a.id, kind: 'complete' }),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([204, 204, 204]);
    const { rows } = await api.database.query<{ nested: number }>(
      `SELECT count(*)::int AS nested FROM songs version JOIN songs main
         ON main.id = version.main_song_id WHERE main.main_song_id IS NOT NULL`,
      [],
    );
    expect(rows[0]?.nested).toBe(0);
  });
});

async function proposal(token: string, songId: string) {
  const response = await api.request(`/songs/${songId}/versions`, token, {
    body: { chordPro: '[A]Proposta fictícia', originalKey: 'A' },
  });
  expect(response.status).toBe(201);
  return (await response.json()) as SongVersion;
}

describe('who may moderate', () => {
  it('refuses every operation to people who are not global moderators', async () => {
    const { author, song, first } = await songBy({ approved: false });

    const attempts = await Promise.all([
      api.request('/moderation/queue', author.token),
      api.request(`/moderation/songs/${song.id}`, author.token),
      decide(author.token, first.id, approval),
      takeDown(author.token, song.id),
      dismiss(author.token, song.id),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([403, 403, 403, 403, 403]);
    expect((await api.request('/moderation/queue')).status).toBe(401);
    expect((await detail(author.token, song.id)).song.status).toBe('pending');
  });
});

describe('the queue', () => {
  it('lists what waits for review and the open reports, with names', async () => {
    const waiting = await songBy({ approved: false });
    const live = await songBy({ approved: true });
    const proposed = await proposal(live.author.token, live.song.id);
    const reader = await account();
    await report(reader.token, live.song.id);

    const found = await queue(live.judge.token);

    const mine = found.submissions.filter((item) =>
      [waiting.song.id, live.song.id].includes(item.song.id),
    );
    expect(mine.map((item) => [item.version.id, item.kind, item.authorName])).toEqual([
      [waiting.first.id, 'new-song', 'Pessoa teste'],
      [proposed.id, 'new-version', 'Pessoa teste'],
    ]);
    const reports = found.reports.filter((item) => item.song.id === live.song.id);
    expect(reports).toMatchObject([
      { reporterName: 'Pessoa teste', report: { reason: 'Conferir', status: 'open' } },
    ]);
  });

  it('describes one case with the published version and the proposal', async () => {
    const { author, judge, song } = await songBy({ approved: true });
    const proposed = await proposal(author.token, song.id);

    const response = await api.request(`/moderation/songs/${song.id}`, judge.token);

    expect(response.status).toBe(200);
    const found = (await response.json()) as ModerationCase;
    expect(found.published?.revision).toBe(1);
    expect(found.pending?.id).toBe(proposed.id);
    expect(found.authorName).toBe('Pessoa teste');
    expect(found.reports).toEqual([]);
    expect((await api.request(`/moderation/songs/${randomUUID()}`, judge.token)).status).toBe(404);
  });
});

describe('a version proposed by the moderation (BR06)', () => {
  it('is attributed to who proposed it, in the queue and in the case', async () => {
    const { judge, song } = await songBy({ approved: true });
    const proposer = await moderator();
    await api.database.query("UPDATE users SET display_name = 'Moderadora teste' WHERE id = $1", [
      proposer.userId,
    ]);
    const proposed = await proposal(proposer.token, song.id);
    const caseSeenBy = async (token: string) =>
      (await (await api.request(`/moderation/songs/${song.id}`, token)).json()) as ModerationCase;

    const listed = (await queue(judge.token)).submissions.find(
      (item) => item.version.id === proposed.id,
    );

    expect(listed).toMatchObject({ kind: 'new-version', authorName: 'Moderadora teste' });
    expect(await caseSeenBy(proposer.token)).toMatchObject({
      authorName: 'Moderadora teste',
      ownSubmission: true,
    });
    expect(await caseSeenBy(judge.token)).toMatchObject({
      authorName: 'Moderadora teste',
      ownSubmission: false,
    });
  });

  it('can be approved by who proposed it, for a song without an author', async () => {
    const { song } = await songBy({ approved: true });
    await api.database.query('UPDATE songs SET submitted_by = NULL WHERE id = $1', [song.id]);
    const proposer = await moderator();
    const reader = await account();
    const proposed = await proposal(proposer.token, song.id);

    expect((await decide(proposer.token, proposed.id, approval)).status).toBe(204);

    expect((await detail(reader.token, song.id)).latest.id).toBe(proposed.id);
  });
});

describe('deciding a submission', () => {
  it('publishes an approved song and records who decided', async () => {
    const { judge, song, first } = await songBy({ approved: false });
    const reader = await account();

    expect((await decide(judge.token, first.id, approval)).status).toBe(204);

    expect((await detail(reader.token, song.id)).song.status).toBe('published');
    const entry = (await queue(judge.token)).history.find((item) => item.songId === song.id);
    expect(entry).toMatchObject({
      action: 'version-approved',
      actorName: 'Pessoa teste',
      versionId: first.id,
      note: 'Versão aprovada.',
      songTitle: song.title,
    });
  });

  it('lets a moderator approve what they sent', async () => {
    const sender = await moderator();
    const other = await moderator();
    const song = await submitted(sender.token);
    const { latest } = await detail(sender.token, song.id);
    const caseSeenBy = async (token: string) =>
      (await (await api.request(`/moderation/songs/${song.id}`, token)).json()) as ModerationCase;

    expect((await caseSeenBy(sender.token)).ownSubmission).toBe(true);
    expect((await caseSeenBy(other.token)).ownSubmission).toBe(false);
    expect((await decide(sender.token, latest.id, approval)).status).toBe(204);
  });

  it('takes only the decision to approve, and a reason to reject', async () => {
    const { judge, first } = await songBy({ approved: false });

    for (const body of [
      { kind: 'approve', evidence: 'x' },
      { kind: 'approve', rights: {} },
      { ...rejection, reason: '' },
      { kind: 'ignore' },
    ]) {
      expect((await decide(judge.token, first.id, body)).status).toBe(400);
    }
    expect((await decide(judge.token, randomUUID(), approval)).status).toBe(404);
    expect((await decide(judge.token, first.id, approval)).status).toBe(204);
    const again = await decide(judge.token, first.id, rejection);
    expect(again.status).toBe(409);
    expect(await errorMessage(again)).toBe('not-pending');
  });

  it('shows the author why a proposal was rejected, keeping the published version', async () => {
    const { author, judge, song } = await songBy({ approved: true });
    const proposed = await proposal(author.token, song.id);

    expect((await decide(judge.token, proposed.id, rejection)).status).toBe(204);

    const mine = await detail(author.token, song.id);
    expect(mine.rejected?.rejectionReason).toBe(rejection.reason);
    expect(mine.latest.revision).toBe(1);
    expect(mine.canPropose).toBe(true);
    expect((await proposal(author.token, song.id)).revision).toBe(3);
  });

  it('makes an approved proposal the version in use', async () => {
    const { author, judge, song } = await songBy({ approved: true });
    const proposed = await proposal(author.token, song.id);
    const reader = await account();

    expect((await decide(judge.token, proposed.id, approval)).status).toBe(204);

    expect((await detail(reader.token, song.id)).latest.id).toBe(proposed.id);
  });

  it('applies only one of simultaneous decisions', async () => {
    const { judge, song, first } = await songBy({ approved: false });
    // Gravação lenta só neste teste, para as decisões se sobreporem sempre.
    await api.database.query(
      `CREATE FUNCTION slow_decision() RETURNS trigger LANGUAGE plpgsql
       AS 'BEGIN PERFORM pg_sleep(0.2); RETURN NEW; END'`,
    );
    await api.database.query(
      `CREATE TRIGGER slow_decision BEFORE UPDATE ON song_versions
       FOR EACH ROW EXECUTE FUNCTION slow_decision()`,
    );
    try {
      const responses = await Promise.all([
        decide(judge.token, first.id, approval),
        decide(judge.token, first.id, rejection),
        decide(judge.token, first.id, approval),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([204, 409, 409]);
    } finally {
      await api.database.query('DROP TRIGGER slow_decision ON song_versions');
      await api.database.query('DROP FUNCTION slow_decision');
    }
    const history = (await queue(judge.token)).history.filter((item) => item.songId === song.id);
    expect(history).toHaveLength(1);
  });
});

describe('reports', () => {
  it('takes a song down, hiding it and closing its reports', async () => {
    const { author, judge, song, first } = await songBy({ approved: true });
    const reader = await account();
    await report(reader.token, song.id);

    expect((await takeDown(judge.token, song.id)).status).toBe(204);

    for (const viewer of [author, reader]) {
      expect((await api.request(`/songs/${song.id}`, viewer.token)).status).toBe(404);
      const version = `/songs/${song.id}/versions/${first.id}`;
      expect((await api.request(version, viewer.token)).status).toBe(404);
    }
    const found = await queue(judge.token);
    expect(found.reports.filter((item) => item.song.id === song.id)).toEqual([]);
    expect(found.history[0]).toMatchObject({ action: 'song-taken-down', songId: song.id });
    const closed = await api.database.query('SELECT status FROM song_reports WHERE song_id = $1', [
      song.id,
    ]);
    expect(closed.rows).toEqual([{ status: 'upheld' }]);
  });

  it('dismisses reports keeping the song available', async () => {
    const { judge, song } = await songBy({ approved: true });
    const reader = await account();
    await report(reader.token, song.id);

    expect((await dismiss(judge.token, song.id)).status).toBe(204);

    expect((await detail(reader.token, song.id)).reportedByMe).toBe(false);
    expect((await queue(judge.token)).history[0]?.action).toBe('reports-dismissed');
  });

  it('refuses to act without a reason or without something to act on', async () => {
    const approved = await songBy({ approved: true });
    const pending = await songBy({ approved: false });
    const { judge } = approved;

    expect((await takeDown(judge.token, approved.song.id, ' ')).status).toBe(400);
    expect((await dismiss(judge.token, approved.song.id, '')).status).toBe(400);
    expect((await takeDown(judge.token, pending.song.id)).status).toBe(409);
    const nothing = await dismiss(judge.token, approved.song.id);
    expect(nothing.status).toBe(409);
    expect(await errorMessage(nothing)).toBe('no-open-report');
    expect((await takeDown(judge.token, randomUUID())).status).toBe(404);
  });
});
