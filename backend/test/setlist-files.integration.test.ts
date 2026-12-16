import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { item, setlistFixtures } from './setlist-fixtures';

let api: Harness;
const { account, ministryWith } = ministryFixtures(() => api);
const { publishedSong, createEvent, save, publish } = setlistFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const POWERPOINT = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

describe.each([
  { file: 'pdf', type: 'application/pdf', signature: '%PDF-' },
  { file: 'pptx', type: POWERPOINT, signature: 'PK\u0003\u0004' },
])('setlist $file endpoint', ({ file, type, signature }) => {
  it('exports stored drafts to editors and published revisions to members', async () => {
    const { admin, guest, ministry } = await ministryWith('Músicos');
    const event = await createEvent(admin.token, ministry.id);
    const song = await publishedSong('Cifra fictícia');
    const path = `/events/${event.id}/setlist/${file}`;
    const draft = `${path}/draft`;
    const published = `${path}/published`;
    const empty = await api.request(draft, admin.token);
    expect(empty.status).toBe(404);
    expect(await empty.json()).toMatchObject({ message: 'setlist-export-empty' });
    expect((await api.request(published, admin.token)).status).toBe(404);
    expect((await save(admin.token, event.id, 1, [item(song, 'one')])).status).toBe(200);
    expect((await api.request(draft, guest.token)).status).toBe(403);
    expect((await api.request(`${path}/invalid`, admin.token)).status).toBe(400);
    expect((await api.request(draft)).status).toBe(401);
    expect((await api.request(draft, (await account()).token)).status).toBe(403);

    expect((await api.request(`${draft}?format=invalid`, admin.token)).status).toBe(400);
    expect((await api.request(`${draft}?format=lyrics`, guest.token)).status).toBe(403);

    const saved = await api.request(draft, admin.token);
    expect(saved.status).toBe(200);
    expect(saved.headers.get('cache-control')).toContain('no-store');
    expect(saved.headers.get('content-type')).toContain(type);
    expect(saved.headers.get('content-disposition')).toBe(
      `attachment; filename="cecilia-repertorio-${event.id}-draft.${file}"`,
    );
    const draftFile = Buffer.from(await saved.arrayBuffer());
    expect(draftFile.subarray(0, signature.length).toString('latin1')).toBe(signature);

    expect((await publish(admin.token, event.id)).status).toBe(200);
    expect((await save(admin.token, event.id, 2, [])).status).toBe(200);
    expect((await api.request(draft, admin.token)).status).toBe(200);
    const released = await api.request(`${published}?format=lyrics`, guest.token);
    expect(released.status).toBe(200);
    expect(released.headers.get('content-disposition')).toBe(
      `attachment; filename="cecilia-repertorio-${event.id}-published-letra.${file}"`,
    );
    const publishedFile = Buffer.from(await released.arrayBuffer());
    expect(publishedFile.subarray(0, signature.length).toString('latin1')).toBe(signature);
  });
});
