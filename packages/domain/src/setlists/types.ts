import type { LiturgicalMoment } from '../liturgy/types';
import type { RosterFunction } from '../rosters/roster';

/** Toda a equipe ou uma função da escala (BR71). */
export type NoteAudience = 'everyone' | RosterFunction;

/** Orientação de quem monta o repertório, como "Baixo: entra só no refrão" (BR71). */
export interface TeamNote {
  readonly audience: NoteAudience;
  readonly text: string;
}

export interface SetlistItem {
  /** Identidade estável do item entre revisões; preferências pessoais usam esta chave. */
  readonly itemKey: string;
  readonly songId: string;
  readonly songVersionId: string;
  readonly moment: LiturgicalMoment | null;
  /** Nome livre do momento do retiro; várias músicas seguidas o repetem (ADR-025). */
  readonly momentName: string | null;
  /** Tom do evento para este item (nome da tonalidade, ex.: "G", "F#m"). */
  readonly eventKey: string;
  /** Ausente ou zero para tocar sem capotraste. */
  readonly capo?: number | undefined;
  /** Uma por público. Ausente equivale a nenhuma. */
  readonly notes?: readonly TeamNote[] | undefined;
}

export interface SetlistDraft {
  readonly items: readonly SetlistItem[];
  /**
   * Os momentos de nome livre, na ordem, com os que ainda não têm música (BR75). Ausente quando não
   * há nenhum e em respostas de servidores anteriores; lê-se com `draftMoments`.
   */
  readonly moments?: readonly string[] | undefined;
}

/** Revisão publicada e imutável (BR10). */
export interface SetlistRevision {
  readonly id: string;
  readonly number: number;
  readonly items: readonly SetlistItem[];
  readonly publishedAt: string;
  readonly publishedBy: string;
}
