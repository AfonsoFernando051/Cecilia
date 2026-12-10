import type { Snapshot } from './batch';
import type { CatalogSong } from '@missa/domain';
import { CatalogReview } from '../../src/catalog';
import { Database } from '../../src/database/database';
import { Authentication } from '../../src/identity/application/authentication';
import { Moderation } from '../../src/moderation/application/moderation';
import type { INestApplication } from '@nestjs/common';
import { BatchError, validate, type Proposal } from './proposals';

function conflicts<T>(current: readonly T[], approved: readonly T[]) {
  return (
    current.length > 0 &&
    (current.length !== approved.length || current.some((v) => !approved.includes(v)))
  );
}

export function fillEmpty(song: CatalogSong, row: Proposal) {
  const { links, themes, moments } = validate(row);
  if (
    row.confiança === 'baixa' ||
    song.status !== 'published' ||
    song.title !== row.título ||
    song.artist !== row.artista
  )
    return null;
  if (
    conflicts(song.tags.themes, themes) ||
    conflicts(song.tags.moments, moments) ||
    (song.tags.seasons.length && !themes.includes('mass'))
  )
    return null;
  for (const provider of ['youtube', 'spotify'] as const) {
    if (song.links[provider] && links[provider] && song.links[provider] !== links[provider])
      return null;
  }
  return {
    links: {
      youtube: song.links.youtube ?? links.youtube,
      spotify: song.links.spotify ?? links.spotify,
    },
    tags: { ...song.tags, themes, moments },
    changed:
      (!song.tags.themes.length && themes.length > 0) ||
      (!song.tags.moments.length && moments.length > 0) ||
      Boolean((!song.links.youtube && links.youtube) || (!song.links.spotify && links.spotify)),
  };
}

function snapshotChanged(song: CatalogSong, initial: Snapshot) {
  return (
    conflicts(initial.themes, song.tags.themes) ||
    conflicts(initial.moments, song.tags.moments) ||
    (initial.youtube !== null && initial.youtube !== song.links.youtube) ||
    (initial.spotify !== null && initial.spotify !== song.links.spotify)
  );
}

export async function applyRow(
  app: Pick<INestApplication, 'get'>,
  token: string,
  row: Proposal,
  initial: Snapshot,
) {
  return app.get(Database).run(async () => {
    const session = await app.get(Authentication).authenticate(token);
    if (!session?.user.isModerator)
      throw new BatchError('É necessária uma sessão ativa da moderação.');
    const entry = await app.get(CatalogReview).lockEntry(row.id);
    if (
      !entry ||
      entry.versions.filter((v) => v.status === 'published').at(-1)?.id !== initial.versionId ||
      snapshotChanged(entry.song, initial)
    )
      return 'revisar';
    const updated = fillEmpty(entry.song, row);
    if (!updated) return 'revisar';
    if (!updated.changed) return 'já preenchida';
    const moderation = app.get(Moderation);
    await moderation.setSongTags(session.user, row.id, updated.tags);
    await moderation.setSongLinks(session.user, row.id, updated.links);
    return 'aplicada';
  });
}
