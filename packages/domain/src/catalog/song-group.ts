import { fail, ok, type Result } from '../shared/result';

/**
 * O que uma versão traz da música: a cifra completa, uma mais fácil ou só o riff (BR58). "Só
 * letra" não está aqui porque não é enviada: sai de qualquer cifra, sem os acordes.
 */
export const SHEET_KINDS = ['complete', 'simplified', 'riff'] as const;
export type SheetKind = (typeof SHEET_KINDS)[number];

/** Como a música aparece para quem procura a principal dela. */
export interface MainSong {
  readonly id: string;
  readonly title: string;
  readonly artist: string;
}

/** De qual música esta é versão; a música sem isto é a principal. */
export interface VersionOf {
  readonly kind: SheetKind;
  /** `null` quando a principal saiu da Biblioteca. */
  readonly main: MainSong | null;
}

/** A escolha de quem envia ou modera; `null` faz da música a principal. */
export interface VersionChoice {
  readonly songId: string;
  readonly kind: SheetKind;
}

export interface GroupMember {
  readonly id: string;
  /** `null` na principal. */
  readonly mainId: string | null;
}

export interface GroupChange {
  readonly songId: string;
  /** Sem `kind`, o tipo que a versão já tinha continua. */
  readonly main: { readonly id: string; readonly kind?: SheetKind } | null;
}

/**
 * As mudanças para associar uma música a outra (BR58). Um grupo tem uma só principal, e nenhuma
 * versão aponta para outra versão: escolher uma versão leva à principal dela, e a principal que
 * vira versão leva junto as suas. `members` traz os grupos das duas músicas.
 */
export function associate(
  members: readonly GroupMember[],
  songId: string,
  choice: VersionChoice | null,
): Result<GroupChange[], 'same-song'> {
  if (choice === null) return ok([{ songId, main: null }]);
  if (choice.songId === songId) return fail('same-song');
  const chosenMain = members.find(({ id }) => id === choice.songId)?.mainId ?? choice.songId;
  // A escolhida era versão desta: as duas trocam de lugar.
  const swaps = chosenMain === songId;
  const mainId = swaps ? choice.songId : chosenMain;
  return ok([
    ...(swaps ? [{ songId: mainId, main: null }] : []),
    { songId, main: { id: mainId, kind: choice.kind } },
    ...members
      .filter((member) => member.mainId === songId && member.id !== mainId)
      .map(({ id }) => ({ songId: id, main: { id: mainId } })),
  ]);
}
