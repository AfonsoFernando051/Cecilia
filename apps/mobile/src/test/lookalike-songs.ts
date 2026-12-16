import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { LiturgicalSeason } from '@missa/domain';

const { users } = MOCK_IDS;

/** Título e artista fictícios, repetidos de propósito: cifras que a lista precisa distinguir. */
export const LOOKALIKE = { title: 'Barco Fictício', artist: 'Autor Fictício' } as const;

/**
 * Publica uma cifra fictícia da Missa, marcada para a Entrada: a coordenação envia e a moderação aprova
 * (BR22). A sessão volta à coordenação.
 */
export async function publishLookalike(
  mock: MockApiClient,
  {
    key,
    lyrics = 'Letra fictícia',
    seasons = [],
  }: { key: string; lyrics?: string; seasons?: readonly LiturgicalSeason[] },
): Promise<string> {
  await mock.controls.signInAs(users.ana);
  const song = await mock.client.songs.submit({
    title: LOOKALIKE.title,
    artists: [LOOKALIKE.artist],
    chordPro: `[${key}]${lyrics}`,
    originalKey: key,
    moments: ['entrance'],
    seasons,
    // Momento e tempo só valem na categoria Missa (BR29).
    themes: ['mass'],
  });
  await mock.controls.signInAs(users.carla);
  const pending = (await mock.client.moderation.get(song.id)).pending;
  if (!pending) throw new Error('A cifra enviada deveria esperar moderação');
  await mock.client.moderation.review(song.id, pending.id, { kind: 'approve' });
  await mock.controls.signInAs(users.ana);
  return song.id;
}
