/** Templates de momentos para todos, com a moderação (BR78), da rota ao banco. */
import type { ModerationQueue, TemplateModeration } from '@missa/api-client';
import type { MomentTemplate, PublicMomentTemplate } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MomentTemplates } from '../src/moment-templates';
import { approve } from './approval-fixtures';
import { startHarness, type Harness } from './harness';
import { errorMessage, ministryFixtures } from './ministry-fixtures';
import { setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account } = ministryFixtures(() => api);
const { moderator, publishedSong } = setlistFixtures(() => api);
type Account = Awaited<ReturnType<typeof account>>;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const reject = (reason: string) => ({ kind: 'reject', reason });
const content = () => ({
  name: `Casamento ${randomUUID().slice(0, 8)}`,
  description: 'Fictício',
  moments: ['Entrada', 'Alianças'],
});

async function templateOf(author: Account) {
  const response = await api.request('/moment-templates', author.token, {
    body: { type: 'wedding', ...content() },
  });
  expect(response.status).toBe(201);
  return (await response.json()) as MomentTemplate;
}
const act = (token: string, method: 'POST' | 'DELETE', id: string, what: string) =>
  api.request(`/moment-templates/${id}/${what}`, token, { method });
const submit = (token: string, id: string) => act(token, 'POST', id, 'submission');
const own = async (token: string, id: string) =>
  ((await (await api.request('/moment-templates', token)).json()) as MomentTemplate[]).find(
    (template) => template.id === id,
  );
const publicOnes = async (token: string) =>
  (await (
    await api.request('/moment-templates?scope=public', token)
  ).json()) as PublicMomentTemplate[];
const publicNamed = async (token: string, name: string) =>
  (await publicOnes(token)).filter((template) => template.name === name);
const desk = async (token: string) => {
  const response = await api.request('/moderation/moment-templates', token);
  expect(response.status).toBe(200);
  return (await response.json()) as TemplateModeration;
};
const pendingOf = async (token: string, name: string) => {
  const found = (await desk(token)).submissions.find(({ template }) => template.name === name);
  if (!found) throw new Error('Envio ausente da fila');
  return found;
};
const review = (token: string, submissionId: string, body: Record<string, unknown>) =>
  api.request(`/moderation/moment-templates/submissions/${submissionId}/review`, token, { body });
const takeDown = (token: string, id: string, body: Record<string, unknown>) =>
  api.request(`/moderation/moment-templates/${id}/take-down`, token, { body });

/** Um template aprovado, com quem o enviou e quem o aprovou. */
async function shared() {
  const [author, judge] = [await account(), await moderator()];
  const template = await templateOf(author);
  expect((await submit(author.token, template.id)).status).toBe(204);
  const { template: sent } = await pendingOf(judge.token, template.name);
  expect((await review(judge.token, sent.id, approve())).status).toBe(204);
  return { author, judge, template };
}

describe('a template shared with everyone (BR78)', () => {
  it('reaches other accounts only after the approval, without the author', async () => {
    const [author, judge, reader] = [await account(), await moderator(), await account()];
    const template = await templateOf(author);
    await submit(author.token, template.id);

    expect(await publicNamed(reader.token, template.name)).toEqual([]);
    expect((await own(author.token, template.id))?.sharing).toMatchObject({ review: 'pending' });
    const waiting = await pendingOf(judge.token, template.name);
    expect(waiting).toMatchObject({
      authorName: 'Pessoa teste',
      ownSubmission: false,
      published: null,
    });
    await review(judge.token, waiting.template.id, approve());

    const [found] = await publicNamed(reader.token, template.name);
    const { type, name, description, moments } = template;
    expect(found).toEqual({ id: waiting.template.id, type, name, description, moments });
    expect((await own(author.token, template.id))?.sharing).toEqual({
      published: true,
      review: 'none',
      reason: null,
    });
    expect(await own(reader.token, template.id)).toBeUndefined();
  });

  it('keeps the public version until the update is approved', async () => {
    const { author, judge, template } = await shared();
    const changed = { ...content(), moments: ['Entrada', 'Saída'] };
    await api.request(`/moment-templates/${template.id}`, author.token, {
      method: 'PUT',
      body: { ...changed, revision: 1 },
    });

    expect(await publicNamed(author.token, template.name)).toHaveLength(1);
    await submit(author.token, template.id);
    expect(await publicNamed(author.token, template.name)).toHaveLength(1);
    const update = await pendingOf(judge.token, changed.name);
    expect(update.published).toMatchObject({ name: template.name, moments: template.moments });
    await review(judge.token, update.template.id, approve());

    expect(await publicNamed(author.token, template.name)).toEqual([]);
    expect(await publicNamed(author.token, changed.name)).toMatchObject([
      { moments: changed.moments },
    ]);
  });

  it('is refused only with a reason, that the author reads', async () => {
    const [author, judge] = [await account(), await moderator()];
    const template = await templateOf(author);
    await submit(author.token, template.id);
    const { template: sent } = await pendingOf(judge.token, template.name);

    expect((await review(judge.token, sent.id, reject(' '))).status).toBe(400);
    expect((await review(judge.token, sent.id, reject('Já existe um igual'))).status).toBe(204);

    expect((await own(author.token, template.id))?.sharing).toEqual({
      published: false,
      review: 'rejected',
      reason: 'Já existe um igual',
    });
    expect(await publicNamed(author.token, template.name)).toEqual([]);
    const again = await review(judge.token, sent.id, approve());
    expect([again.status, await errorMessage(again)]).toEqual([409, 'template-not-in-review']);
  });

  it('leaves the list when the author or the moderation decides', async () => {
    const byAuthor = await shared();
    expect(
      (await act(byAuthor.author.token, 'DELETE', byAuthor.template.id, 'publication')).status,
    ).toBe(204);
    expect(await publicNamed(byAuthor.author.token, byAuthor.template.name)).toEqual([]);

    const { author, judge, template } = await shared();
    const [found] = await publicNamed(judge.token, template.name);
    const id = found?.id ?? '';
    expect((await takeDown(judge.token, id, {})).status).toBe(400);
    expect((await takeDown(judge.token, id, { reason: 'Nome de pessoas' })).status).toBe(204);
    expect(await publicNamed(author.token, template.name)).toEqual([]);
    expect((await own(author.token, template.id))?.sharing).toMatchObject({
      review: 'taken-down',
      reason: 'Nome de pessoas',
    });
    expect((await takeDown(judge.token, id, { reason: 'De novo' })).status).toBe(409);
  });

  it('lets the author cancel what is waiting, one submission per template', async () => {
    const author = await account();
    const template = await templateOf(author);
    await submit(author.token, template.id);

    const twice = await submit(author.token, template.id);
    expect([twice.status, await errorMessage(twice)]).toEqual([409, 'template-in-review']);
    expect((await act(author.token, 'DELETE', template.id, 'submission')).status).toBe(204);
    expect((await own(author.token, template.id))?.sharing).toMatchObject({ review: 'none' });
    expect((await act(author.token, 'DELETE', template.id, 'submission')).status).toBe(409);
    expect((await act(author.token, 'DELETE', template.id, 'publication')).status).toBe(409);
  });

  it('refuses to send again what is already public', async () => {
    const { author, template } = await shared();

    const same = await submit(author.token, template.id);

    expect([same.status, await errorMessage(same)]).toEqual([400, 'template-already-shared']);
  });

  it('holds five waiting per account, even when two arrive together', async () => {
    const author = await account();
    const templates: MomentTemplate[] = [];
    for (let n = 0; n < 6; n++) templates.push(await templateOf(author));
    for (const { id } of templates.slice(0, 4)) await submit(author.token, id);

    const both = await Promise.all(templates.slice(4).map(({ id }) => submit(author.token, id)));

    expect(both.map(({ status }) => status).sort()).toEqual([204, 400]);
  });

  it('is out of reach for other accounts and for who does not moderate', async () => {
    const { template } = await shared();
    const other = await account();

    for (const [method, what] of [
      ['POST', 'submission'],
      ['DELETE', 'submission'],
      ['DELETE', 'publication'],
    ] as const) {
      expect((await act(other.token, method, template.id, what)).status).toBe(404);
    }
    expect((await api.request('/moderation/moment-templates', other.token)).status).toBe(403);
    expect((await review(other.token, randomUUID(), approve())).status).toBe(403);
    expect((await takeDown(other.token, randomUUID(), { reason: 'x' })).status).toBe(403);
    expect((await api.request('/moment-templates?scope=public')).status).toBe(401);
  });

  it('records each decision apart from those of the songs, which older apps read', async () => {
    const song = await publishedSong();
    const { judge, template } = await shared();

    const { history } = await desk(judge.token);
    expect(history[0]).toMatchObject({ action: 'template-approved', templateName: template.name });
    const queue = (await (
      await api.request('/moderation/queue', judge.token)
    ).json()) as ModerationQueue;
    expect(queue.history.map(({ songId }) => songId)).toContain(song.songId);
    expect(queue.history.every(({ action }) => !action.startsWith('template'))).toBe(true);
  });

  it('warns the moderator about their own submission', async () => {
    const judge = await moderator();
    const template = await templateOf(judge);
    await submit(judge.token, template.id);

    expect((await pendingOf(judge.token, template.name)).ownSubmission).toBe(true);
  });

  it('stays without an author when the account leaves, and only what was approved', async () => {
    const { author, judge, template } = await shared();
    const waiting = await templateOf(author);
    await submit(author.token, waiting.id);

    await api.get(MomentTemplates).eraseOf(author.userId);

    expect(await publicNamed(judge.token, template.name)).toHaveLength(1);
    const { submissions, published } = await desk(judge.token);
    expect(submissions.some(({ template: sent }) => sent.name === waiting.name)).toBe(false);
    expect(published.find((entry) => entry.template.name === template.name)).toMatchObject({
      authorName: null,
    });
    const { rows } = await api.database.query(
      'SELECT 1 FROM moment_templates WHERE owner_id = $1',
      [author.userId],
    );
    expect(rows).toEqual([]);
  });

  it('leaves with the template its author deletes, and the decision stays recorded', async () => {
    const { author, judge, template } = await shared();

    await api.request(`/moment-templates/${template.id}`, author.token, { method: 'DELETE' });

    expect(await publicNamed(judge.token, template.name)).toEqual([]);
    expect((await desk(judge.token)).history[0]).toMatchObject({
      action: 'template-approved',
      templateName: null,
    });
  });

  it('gives one answer when the author cancels while the moderation approves', async () => {
    const [author, judge] = [await account(), await moderator()];
    for (let round = 0; round < 5; round++) {
      const template = await templateOf(author);
      await submit(author.token, template.id);
      const { template: sent } = await pendingOf(judge.token, template.name);

      const [approved, cancelled] = await Promise.all([
        review(judge.token, sent.id, approve()),
        act(author.token, 'DELETE', template.id, 'submission'),
      ]);

      expect([approved.status, cancelled.status].sort()).toEqual([204, 409]);
      expect(await publicNamed(judge.token, template.name)).toHaveLength(
        approved.status === 204 ? 1 : 0,
      );
    }
  });
});
