import type { Snapshot } from './batch';
import type { CatalogSong, User } from '@missa/domain';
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
  // Sem classificação segura, só os links valem: título e intérprete já os confirmam.
  const classified = row.confiança !== 'baixa';
  if (song.status !== 'published' || song.title !== row.título || song.artist !== row.artista)
    return null;
  if (
    classified &&
    (conflicts(song.tags.themes, themes) ||
      conflicts(song.tags.moments, moments) ||
      (song.tags.seasons.length && !themes.includes('mass')))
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
    tags: classified ? { ...song.tags, themes, moments } : song.tags,
    changed:
      (classified && !song.tags.themes.length && themes.length > 0) ||
      (classified && !song.tags.moments.length && moments.length > 0) ||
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

/** Quem assina a gravação na auditoria; só uma conta de moderação vale. */
export type Authorize = () => Promise<User>;
type App = Pick<INestApplication, 'get'>;

export function bySession(app: App, token: string): Authorize {
  return async () => {
    const session = await app.get(Authentication).authenticate(token);
    if (!session?.user.isModerator)
      throw new BatchError('É necessária uma sessão ativa da moderação.');
    return session.user;
  };
}

/** Para quem opera o banco local: sem sessão, mas a conta precisa ser de moderação. */
export function byOperator(app: App, email: string): Authorize {
  return async () => {
    const { rows } = await app.get(Database).query<User>(
      `SELECT id, display_name AS "displayName", email, is_moderator AS "isModerator"
         FROM users WHERE lower(email) = lower($1) AND is_moderator`,
      [email],
    );
    const [moderator, ...others] = rows;
    if (!moderator || others.length)
      throw new BatchError('Informe o e-mail de uma única conta de moderação.');
    return moderator;
  };
}

export async function applyRow(app: App, authorize: Authorize, row: Proposal, initial: Snapshot) {
  return app.get(Database).run(async () => {
    const moderator = await authorize();
    const entry = await app.get(CatalogReview).lockEntry(row.id);
    if (
      !entry ||
      entry.versions.filter((v) => v.status === 'published').at(-1)?.id !== initial.versionId ||
      snapshotChanged(entry.song, initial)
    )
      return 'revisar';
    const updated = fillEmpty(entry.song, row);
    if (!updated) return 'revisar';
    const classified = row.confiança !== 'baixa';
    if (!updated.changed) return classified ? 'já preenchida' : 'revisar';
    const moderation = app.get(Moderation);
    if (classified) await moderation.setSongTags(moderator, row.id, updated.tags);
    await moderation.setSongLinks(moderator, row.id, updated.links);
    return 'aplicada';
  });
}
