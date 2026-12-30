import type {
  LiturgicalMoment,
  MelodyRange,
  Result,
  RosterFunction,
  SongLinks,
  TeamNote,
} from '@missa/domain';

/** Item do repertório com o necessário para tocar sem rede (ADR-004). */
export interface ManifestItem {
  readonly itemKey: string;
  /** Ausente nas cópias gravadas antes das anotações (BR72). */
  readonly songId?: string;
  readonly songVersionId: string;
  readonly hash: string;
  readonly songTitle: string;
  readonly originalKey: string;
  /** Ausente quando ninguém informou e nas cópias gravadas antes disso (BR54). */
  readonly melody?: MelodyRange;
  readonly eventKey: string;
  readonly capo?: number;
  readonly moment: LiturgicalMoment | null;
  /** Nome livre do momento do retiro; ausente nas cópias gravadas antes dele (ADR-025). */
  readonly momentName?: string | null;
  /** Onde ouvir a música; ausente nas cópias gravadas antes dos links (BR19). */
  readonly links?: SongLinks;
  /** Orientações da equipe; ausentes quando não há (BR71). */
  readonly notes?: readonly TeamNote[];
  /** O lembrete particular da pessoa, como estava ao baixar (BR72). */
  readonly personalNote?: string;
}

/** O que a cópia guarda: o repertório publicado de um evento ou uma playlist (ADR-037). */
export type OfflineKind = 'event' | 'playlist';

/** Manifesto de uma revisão publicada para uso offline (ADR-004). */
export interface OfflineManifest {
  /**
   * Ausente nas cópias gravadas antes das playlists, que são de evento. Na playlist, `eventId` e
   * `eventTitle` carregam o id e o nome dela: renomear os campos exigiria migrar as cópias
   * guardadas nos aparelhos (ADR-037).
   */
  readonly kind?: OfflineKind;
  readonly eventId: string;
  readonly eventTitle: string;
  readonly revision: number;
  /** Até quando a cópia pode ser aberta (ISO 8601, UTC); o servidor a define (DEM-006). */
  readonly validUntil: string;
  /** O que a pessoa faz na escala deste evento, para destacar as anotações dela (BR71). */
  readonly ownFunctions?: readonly RosterFunction[];
  readonly items: readonly ManifestItem[];
}

/** Conteúdo ChordPro por `songVersionId`. */
export type Payloads = Readonly<Record<string, string>>;

export interface ManifestProblem {
  readonly songVersionId: string;
  readonly problem: 'missing' | 'hash-mismatch';
}

/** Função de hash injetada; a implementação criptográfica fica no adaptador da plataforma. */
export type HashFunction = (content: string) => string;

type ValidationResult =
  | { readonly ok: true; readonly value: Payloads }
  | { readonly ok: false; readonly error: readonly ManifestProblem[] };

function problemFor(
  item: ManifestItem,
  payloads: Payloads,
  hash: HashFunction,
): ManifestProblem | null {
  const content = payloads[item.songVersionId];
  if (content === undefined) return { songVersionId: item.songVersionId, problem: 'missing' };
  if (hash(content) !== item.hash) {
    return { songVersionId: item.songVersionId, problem: 'hash-mismatch' };
  }
  return null;
}

export function validateManifest(
  manifest: OfflineManifest,
  payloads: Payloads,
  hash: HashFunction,
): ValidationResult {
  const problems = manifest.items
    .map((item) => problemFor(item, payloads, hash))
    .filter((problem): problem is ManifestProblem => problem !== null);
  return problems.length === 0 ? { ok: true, value: payloads } : { ok: false, error: problems };
}

export type { Result };
