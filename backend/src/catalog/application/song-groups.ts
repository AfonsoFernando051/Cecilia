import { associate, type VersionChoice, type VersionOf } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { SongRepository } from './ports';

/**
 * Associa a música a outra, ou a torna principal com `null` (BR58). Só vale versão de música
 * publicada, para não revelar nem apontar para a que ninguém vê (BR04). Dentro de uma transação que
 * já chamou `lockGroups`: duas associações ao mesmo tempo formariam versão de versão.
 */
export async function setVersionOf(
  songs: SongRepository,
  songId: string,
  choice: VersionChoice | null,
): Promise<VersionOf | null> {
  if (choice && (await songs.find(choice.songId))?.status !== 'published') {
    throw new ApplicationError('invalid', 'main-not-published');
  }
  const members = await songs.groupMembers(choice ? [songId, choice.songId] : [songId]);
  const changes = associate(members, songId, choice);
  if (!changes.ok) throw new ApplicationError('invalid', changes.error);
  await songs.saveGroupChanges(changes.value);
  return (await songs.find(songId))?.versionOf ?? null;
}
