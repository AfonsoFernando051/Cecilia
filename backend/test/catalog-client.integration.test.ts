/**
 * Os adaptadores de catálogo, repertórios, sugestões e pacote offline contra a API de
 * verdade, pelos dois transportes: cookies com CSRF (web) e token (app).
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clientFixtures, peopleOf } from './client-fixtures';
import { startHarness, type Harness } from './harness';
import { setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { browser, device } = clientFixtures(() => api);
const { publishedSong } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const transports = [
  ['web (cookies)', () => browser().session],
  ['app (token)', () => device().openApp()],
] as const;

describe.each(transports)('catalog and setlists, %s', (_, newSession) => {
  const { somebody, coordinator } = peopleOf(newSession);

  /** Título único, para a busca encontrar só o que este teste publicou. */
  const unique = () => `Cântico ${randomUUID().slice(0, 8)}`;

  const mass = (ministryId: string) => ({
    ministryId,
    type: 'mass' as const,
    title: 'Missa de teste',
    startsAt: '2027-01-10T13:00:00.000Z',
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Matriz',
  });

  const entry = (published: { songId: string; versionId: string }, itemKey = 'k1') => ({
    itemKey,
    songId: published.songId,
    songVersionId: published.versionId,
    moment: 'entrance' as const,
    momentName: null,
    eventKey: 'G',
  });

  it('searches the catalog ignoring accents, reads a song and one of its versions', async () => {
    const title = unique();
    const published = await publishedSong(title);
    const reader = await somebody();
    const { songs } = reader.client;

    const found = await songs.search({
      query: title.toLowerCase().replace('â', 'a'),
      moment: 'entrance',
      page: 1,
      pageSize: 5,
    });
    const detail = await songs.get(published.songId);

    expect(found).toMatchObject({ total: 1, page: 1, pageSize: 5, items: [{ title }] });
    expect(detail).toMatchObject({ song: { title }, proposed: null, reportedByMe: false });
    await expect(songs.getVersion(published.songId, published.versionId)).resolves.toEqual(
      detail.latest,
    );
    // Uma música sem tempo litúrgico marcado não entra num filtro por tempo.
    expect(
      await songs.search({ query: title, season: 'lent', page: 1, pageSize: 5 }),
    ).toMatchObject({ total: 0 });
  });

  it('sends a song to moderation, which keeps it from the others', async () => {
    const author = await somebody();
    const other = await somebody();
    const title = unique();

    const submitted = await author.client.songs.submit({
      title,
      artists: ['Autor fictício'],
      chordPro: `{title: ${title}}\n[G]Letra fictícia`,
      originalKey: 'G',
      moments: ['entrance'],
      themes: ['mass'],
    });

    expect(submitted).toMatchObject({ title, status: 'pending', submittedBy: author.user.id });
    const mine = await author.client.songs.get(submitted.id);
    expect(mine.latest).toMatchObject({ status: 'pending' });
    await expect(other.client.songs.get(submitted.id)).rejects.toMatchObject({
      kind: 'not_found',
    });
    expect(await other.client.songs.search({ query: title, page: 1, pageSize: 5 })).toMatchObject({
      total: 0,
    });
  });

  it('reports a published song once per person', async () => {
    const published = await publishedSong(unique());
    const reader = await somebody();

    await reader.client.songs.report(published.songId, 'Letra com erro');

    await expect(reader.client.songs.get(published.songId)).resolves.toMatchObject({
      reportedByMe: true,
    });
    await expect(reader.client.songs.report(published.songId, 'De novo')).rejects.toMatchObject({
      kind: 'conflict',
      message: 'already-reported',
    });
  });

  it('suggests published songs for a moment, with the reason, beside the computed day', async () => {
    const title = unique();
    await publishedSong(title);
    const reader = await somebody();

    const suggestions = await reader.client.liturgy.suggestions({
      date: '2027-01-10',
      moment: 'entrance',
    });

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions[0]?.reasons).toEqual(['moment']);
    await expect(reader.client.liturgy.day('2027-01-10')).resolves.toMatchObject({
      date: '2027-01-10',
      season: 'christmas',
      celebration: 'Batismo do Senhor',
      source: { isMock: false, reviewed: false },
    });
    await expect(reader.client.liturgy.month(2027, 1)).resolves.toHaveLength(31);
  });

  it('edits, saves and publishes a setlist, and lets a musician read the publication', async () => {
    const admin = await coordinator();
    const published = await publishedSong(unique());
    const created = await admin.client.events.create(mass(admin.ministry.id));
    const { setlists } = admin.client;

    const opened = await setlists.get(created.id);
    expect(opened).toMatchObject({ canEdit: true, canPublish: true, published: null });
    const saved = await setlists.saveDraft(
      created.id,
      { items: [entry(published)] },
      opened.draftVersion,
    );
    expect(saved.draft.items).toEqual([entry(published)]);
    await expect(
      setlists.saveDraft(created.id, { items: [] }, opened.draftVersion),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'stale-draft' });

    const key = randomUUID();
    const first = await setlists.publish(created.id, key);
    const again = await setlists.publish(created.id, key);
    expect(first.published?.number).toBe(1);
    expect(again.published?.number).toBe(1);

    const musician = await somebody();
    const invitation = await admin.client.ministries.createInvitation(
      admin.ministry.id,
      admin.musicians,
    );
    await musician.client.ministries.acceptInvitation(invitation.code);
    const read = await musician.client.setlists.get(created.id);
    expect(read).toMatchObject({ canEdit: false, canPublish: false, draft: { items: [] } });
    expect(read.published?.items).toEqual([entry(published)]);
    await expect(
      musician.client.setlists.saveDraft(created.id, { items: [] }, read.draftVersion),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('serves the package of the published revision only to members', async () => {
    const admin = await coordinator();
    const published = await publishedSong(unique());
    const created = await admin.client.events.create(mass(admin.ministry.id));
    await expect(admin.client.offline.manifest(created.id)).rejects.toMatchObject({
      kind: 'not_found',
      message: 'not-published',
    });
    const opened = await admin.client.setlists.get(created.id);
    await admin.client.setlists.saveDraft(
      created.id,
      { items: [entry(published)] },
      opened.draftVersion,
    );
    await admin.client.setlists.publish(created.id, randomUUID());

    const { manifest, payloads } = await admin.client.offline.manifest(created.id);

    expect(manifest).toMatchObject({ eventId: created.id, revision: 1 });
    expect(manifest.items).toHaveLength(1);
    expect(payloads[published.versionId]).toContain('Letra fictícia');
    const stranger = await somebody();
    await expect(stranger.client.offline.manifest(created.id)).rejects.toMatchObject({
      kind: 'forbidden',
    });
    await expect(stranger.client.setlists.get(created.id)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });
});
