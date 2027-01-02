import type { LiturgicalMoment, LiturgicalSeason, SongGenre, SongTheme } from '@missa/domain';
import type { VersionDraft } from './version-draft';

/**
 * O que a pessoa preenche; numa nova versão, só o título fica fixo, e as marcações e os
 * links só valem quando a moderação a aprova (BR19, BR21).
 */
export interface SongDraft {
  readonly title: string;
  /** Um campo por artista, de 1 a 5; os em branco ficam de fora ao enviar. */
  readonly artists: readonly string[];
  readonly originalKey: string;
  readonly chordPro: string;
  readonly moments: readonly LiturgicalMoment[];
  /** Vazio significa adequada a qualquer tempo. */
  readonly seasons: readonly LiturgicalSeason[];
  /** Categorias para além da missa, como Animação e Adoração; vazio significa nenhuma. */
  readonly themes: readonly SongTheme[];
  /** Só em Resenha/Fraternidade (BR83); vazio significa nenhum. */
  readonly genres: readonly SongGenre[];
  /**
   * Na música nova, valem ao publicar; numa nova versão, só quando a moderação a aprova (BR19).
   * Em branco, o link da música não muda.
   */
  readonly youtube: string;
  readonly spotify: string;
  /** As notas extremas da melodia, em MIDI, no tom original; opcionais (BR54). */
  readonly melodyLowest?: number | null;
  readonly melodyHighest?: number | null;
  /** Só na música nova: de qual ela é versão; ausente quando é a principal (BR58). */
  readonly versionOf?: VersionDraft | null;
  readonly authorized: boolean;
}
