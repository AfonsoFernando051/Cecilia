import type { SongDetail } from '@missa/api-client';
import type { CatalogSong, MinistryEvent, SetlistItem } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { approve } from './approval-fixtures';

export const item = (
  song: { songId: string; versionId: string },
  itemKey: string,
  eventKey = 'G',
): SetlistItem => ({
  itemKey,
  songId: song.songId,
  songVersionId: song.versionId,
  moment: 'entrance',
  momentName: null,
  eventKey,
});

/** Preparação de eventos, músicas publicadas e repertórios pela própria API. */
export function setlistFixtures(harness: () => Harness) {
  const { account } = ministryFixtures(harness);

  async function moderator() {
    const found = await account();
    await harness().database.query('UPDATE users SET is_moderator = true WHERE id = $1', [
      found.userId,
    ]);
    return found;
  }

  const submitSong = async (
    token: string,
    title = `Canção ${randomUUID()}`,
    more: Record<string, unknown> = {},
  ) => {
    const response = await harness().request('/songs/submissions', token, {
      body: {
        title,
        artists: ['Autor fictício'],
        chordPro: `{title: ${title}}\n[G]Letra fictícia`,
        originalKey: 'G',
        moments: ['entrance'],
        themes: ['mass'],
        ...more,
      },
    });
    return (await response.json()) as CatalogSong;
  };

  const versionOf = async (token: string, songId: string) =>
    ((await (await harness().request(`/songs/${songId}`, token)).json()) as SongDetail).latest;

  /** Música publicada pela API: uma conta envia, a moderação aprova (BR22). */
  async function publishedSong(title?: string, more?: Record<string, unknown>) {
    const judge = await moderator();
    const author = await account();
    const song = await submitSong(author.token, title, more);
    const version = await versionOf(author.token, song.id);
    const response = await harness().request(
      `/moderation/submissions/${version.id}/decision`,
      judge.token,
      { body: approve() },
    );
    expect(response.status).toBe(204);
    return { judge, author, songId: song.id, versionId: version.id };
  }

  const createEvent = async (token: string, ministryId: string) =>
    (await (
      await harness().request(`/ministries/${ministryId}/events`, token, {
        body: {
          type: 'mass',
          title: 'Missa de teste',
          startsAt: '2027-01-10T13:00:00Z',
          timezone: 'America/Sao_Paulo',
          location: 'Igreja (fictícia)',
        },
      })
    ).json()) as MinistryEvent;

  const save = (token: string, eventId: string, version: number | undefined, items: unknown[]) =>
    harness().request(`/events/${eventId}/setlist/draft`, token, {
      method: 'PUT',
      body: { items },
      ...(version === undefined ? {} : { headers: { 'if-match': `"${version}"` } }),
    });

  const publish = (token: string, eventId: string, key: string | undefined = randomUUID()) =>
    harness().request(`/events/${eventId}/setlist/publish`, token, {
      method: 'POST',
      ...(key === undefined ? {} : { headers: { 'idempotency-key': key } }),
    });

  return { moderator, submitSong, versionOf, publishedSong, createEvent, save, publish };
}
