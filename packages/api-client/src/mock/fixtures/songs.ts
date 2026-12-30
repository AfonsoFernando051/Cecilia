import type {
  CatalogSong,
  LiturgicalMoment,
  LiturgicalSeason,
  MelodyRange,
  SheetKind,
  SongGenre,
  SongTheme,
  SongVersion,
} from '@missa/domain';
import { MOCK_IDS } from './ids';

/**
 * Catálogo fictício. Títulos, letras e cifras foram criados para a demonstração;
 * não reproduzem obras existentes.
 */
export interface SongFixture {
  readonly song: CatalogSong;
  readonly versions: readonly SongVersion[];
}

const NOTICE = '{c: Letra e cifra fictícias, criadas para a demonstração}';
const CREATED_AT = '2026-10-01T12:00:00.000Z';

interface SongSpec {
  readonly id: string;
  readonly title: string;
  /** Sem ele, o artista padrão do catálogo fictício. */
  readonly artist?: string;
  readonly key: string;
  /** Notas fictícias, como a cifra: mostram o tom para a minha voz (BR54). */
  readonly melody?: MelodyRange;
  readonly moments: readonly LiturgicalMoment[];
  readonly seasons?: readonly LiturgicalSeason[];
  readonly themes?: readonly SongTheme[];
  readonly genres?: readonly SongGenre[];
  readonly celebrations?: readonly string[];
  readonly status?: CatalogSong['status'];
  readonly submittedBy?: string;
  readonly body: readonly string[];
  readonly previousBody?: readonly string[];
}

const ARTIST = 'Grupo Exemplo (fictício)';
const CHOIR = 'Coro Exemplo (fictício)';
const GROUP_REF = { id: MOCK_IDS.artists.group, name: ARTIST };
const CHOIR_REF = { id: MOCK_IDS.artists.choir, name: CHOIR };

function chordPro(spec: SongSpec, body: readonly string[]): string {
  return [
    `{title: ${spec.title}}`,
    `{artist: ${spec.artist ?? ARTIST}}`,
    `{key: ${spec.key}}`,
    NOTICE,
    '',
    ...body,
  ].join('\n');
}

function toFixture(spec: SongSpec): SongFixture {
  const bodies = spec.previousBody ? [spec.previousBody, spec.body] : [spec.body];
  return {
    song: {
      id: spec.id,
      title: spec.title,
      artist: spec.artist ?? ARTIST,
      artists: [spec.artist === CHOIR ? CHOIR_REF : GROUP_REF],
      status: spec.status ?? 'published',
      ...(spec.submittedBy ? { submittedBy: spec.submittedBy } : {}),
      links: { youtube: null, spotify: null },
      tags: {
        moments: spec.moments,
        seasons: spec.seasons ?? [],
        // A música com momento da liturgia é da missa.
        themes: [...(spec.moments.length > 0 ? ['mass' as const] : []), ...(spec.themes ?? [])],
        genres: spec.genres ?? [],
        celebrations: spec.celebrations ?? [],
      },
    },
    versions: bodies.map((body, index) => ({
      id: `${spec.id}-v${index + 1}`,
      songId: spec.id,
      revision: index + 1,
      chordPro: chordPro(spec, body),
      originalKey: spec.key,
      ...(spec.melody ? { melody: spec.melody } : {}),
      createdAt: CREATED_AT,
      status: spec.status === 'pending' ? 'pending' : 'published',
    })),
  };
}

const specs: readonly SongSpec[] = [
  {
    id: MOCK_IDS.songs.morningLight,
    title: 'Luz da Manhã',
    key: 'G',
    moments: ['entrance'],
    themes: ['animation'],
    // Quem enviou pode propor novas versões (demonstra a edição de cifra).
    submittedBy: MOCK_IDS.users.ana,
    previousBody: ['[G]Luz da manhã, vem [C]clarear', '[D]nossos passos no [G]lugar'],
    body: [
      '{start_of_verse}',
      '[G]Luz da ma[D/F#]nhã, vem cla[Em7]rear',
      '[C7M]nossos pas[G/B]sos neste lu[Am7]gar',
      '[C]onde a comuni[D]dade se re[G]úne',
      '{end_of_verse}',
      '',
      '{start_of_chorus: Refrão}',
      '[C]Abre a [D]porta, ó [Bm7]povo [Em7]fiel',
      '[Am7]canta jun[D4(9)]to e ergue o o[G]lhar',
      '{end_of_chorus}',
    ],
  },
  {
    id: 'song-vigil-path',
    title: 'Caminho de Vigília',
    key: 'D',
    melody: { lowest: 57, highest: 74 },
    moments: ['entrance', 'final'],
    themes: ['holy_spirit'],
    seasons: ['advent'],
    celebrations: ['Domingo de exemplo do Advento II'],
    body: [
      '{start_of_verse}',
      '[D]Vela acesa na ja[A/C#]nela',
      '[Bm7]a espera se faz [G7M]canção',
      '[Em7]cada passo é sen[A4]tinela',
      '[D]no silêncio do cora[A]ção',
      '{end_of_verse}',
      '',
      '{start_of_chorus: Refrão}',
      '[G]Vem, ma[A]nhã, [F#m7]vem cla[Bm7]rear',
      '[Em7]o ca[A]minho a pre[D]parar',
      '{end_of_chorus}',
    ],
  },
  {
    id: 'song-gathered-table',
    title: 'Reunidos à Mesa',
    key: 'C',
    moments: ['entrance'],
    body: [
      '[C]Chegam de [C/G]longe, chegam de [F]perto',
      '[Dm7]trazem nas [G]mãos o seu [C]dia',
      '[Am7]mesa ser[Em7]vida, ca[F]minho a[G]berto',
      '[F]casa que [G4]vira ale[C]gria',
    ],
  },
  {
    id: 'song-mercy',
    title: 'Perdão, Senhor (exemplo)',
    key: 'Am',
    moments: ['penitential'],
    body: [
      '[Am]Dos passos in[Dm]certos',
      '[G]das portas fe[C]chadas',
      '[F]acolhe e re[E7]colhe',
      '[Am]as nossas jor[E7]nadas',
      '[Am]Perdão, Se[Dm]nhor, per[E7]dão',
    ],
  },
  {
    id: 'song-gloria',
    title: 'Glória de Exemplo',
    artist: CHOIR,
    key: 'F',
    moments: ['gloria'],
    seasons: ['christmas', 'ordinary', 'easter'],
    body: [
      '{start_of_chorus: Refrão}',
      '[F]Glória, [C/E]glória, [Dm7]glória',
      '[Bb9]canta a terra e o [C]céu',
      '{end_of_chorus}',
      '',
      '[Bb]Voz que se le[C]vanta no a[Am7]manhe[Dm7]cer',
      '[Gm7]luz que se re[C4]parte para a[F]colher',
    ],
  },
  {
    id: 'song-acclamation',
    title: 'Aclamação de Exemplo',
    key: 'A',
    moments: ['gospel_acclamation'],
    body: ['[A]Ale[E/G#]luia, [F#m7]ale[D7M]luia', '[Bm7]a Pa[E4]lavra vem fa[A]lar'],
  },
  {
    id: 'song-bread-wine',
    title: 'Pão e Vinho',
    key: 'E',
    moments: ['offertory'],
    body: [
      '[E]Trigo do [B/D#]campo, [C#m7]uva da en[A7M]costa',
      '[F#m7]trabalho de [B4]muitas [E]mãos',
      '[A]tudo o que [B]somos, [G#m7]simples res[C#m7]posta',
      '[F#m7]sobe ao al[B]tar como [E]canção',
    ],
  },
  {
    id: 'song-simple-offering',
    title: 'Oferta Simples',
    key: 'Bb',
    moments: ['offertory'],
    seasons: ['ordinary'],
    body: [
      '[Bb]Pouco que [F/A]tenho, [Gm7]tudo o que [Eb7M]sou',
      '[Cm7]ponho na [F4]mesa do Se[Bb]nhor',
    ],
  },
  {
    id: 'song-holy',
    title: 'Santo de Exemplo',
    artist: CHOIR,
    key: 'C',
    moments: ['holy'],
    body: [
      '[C]Santo, [G/B]santo, [Am7]santo',
      '[F]céus e [G]terra a can[C]tar',
      '[F]Hosana nas al[G]turas',
    ],
  },
  {
    id: 'song-lamb',
    title: 'Cordeiro de Exemplo',
    artist: CHOIR,
    key: 'Am',
    moments: ['lamb_of_god'],
    body: [
      '[Am]Cordeiro manso, [F]paz que [G]vem',
      '[Am]dai-nos a [E7]paz',
      '[Am]dai-nos a [E7]paz',
    ],
  },
  {
    id: 'song-serene-communion',
    title: 'Comunhão Serena',
    key: 'D',
    moments: ['communion'],
    body: [
      '{start_of_verse}',
      '[D]Na mesa [F#m7]simples, [G7M]pão repar[A]tido',
      '[Bm7]cada um [F#m7]traz o seu [G7M]sentido',
      '[Em7]e o silêncio [A4]vira [D]prece',
      '{end_of_verse}',
      '',
      '{start_of_chorus: Refrão}',
      '[G7M]Fica co[A]nosco, [F#m7]fica a[Bm7]qui',
      '[Em7]serena [A]paz em [D]mim',
      '{end_of_chorus}',
    ],
  },
  {
    id: 'song-presence',
    title: 'Presença',
    key: 'Eb',
    moments: ['communion'],
    themes: ['adoration'],
    body: [
      '[Eb]Como a [Bb/D]chuva [Cm7]mansa',
      '[Ab7M]tua pre[Bb4]sença [Eb]vem',
      '[Fm7]e a esperança [Bb]dança',
      '[Ab]no [Bb]peito de al[Eb]guém',
    ],
  },
  {
    id: 'song-gratitude',
    title: 'Gratidão',
    key: 'G',
    moments: ['thanksgiving'],
    themes: ['moments', 'adoration'],
    body: [
      '[G7M]Obrigado pelo [C7M]dia',
      '[Am7]pela mesa, [D4(9)]pela [G7M]luz',
      '[Em7]pela simples ale[C7M]gria',
      '[Am7]que o caminho nos con[D]duz',
    ],
  },
  {
    id: 'song-gratitude-choir',
    title: 'Gratidão',
    artist: CHOIR,
    key: 'E',
    moments: ['thanksgiving'],
    themes: ['moments', 'adoration'],
    body: [
      '[E]Obrigado pelo [A]dia',
      '[C#m]pela mesa, [B]pela [E]luz',
      '[E]pela simples ale[A]gria',
      '[B]que o caminho nos con[E]duz',
    ],
  },
  {
    id: 'song-gratitude-simplified',
    title: 'Gratidão',
    key: 'G',
    moments: ['thanksgiving'],
    themes: ['moments', 'adoration'],
    body: [
      '[G]Obrigado pelo [C]dia',
      '[Am]pela mesa, [D]pela [G]luz',
      '[Em]pela simples ale[C]gria',
      '[Am]que o caminho nos con[D]duz',
    ],
  },
  {
    id: 'song-gratitude-riff',
    title: 'Gratidão',
    key: 'G',
    moments: ['thanksgiving'],
    themes: ['moments', 'adoration'],
    body: [
      '{start_of_tab: Introdução}',
      'e|-----3-----0-----|',
      'B|---0---0-----1---|',
      'G|-0-------0-------|',
      'D|-----------------|',
      '{end_of_tab}',
    ],
  },
  {
    id: 'song-sending',
    title: 'Envio',
    key: 'A',
    moments: ['final'],
    body: [
      '[A]Vamos em [E/G#]paz, [F#m7]vamos a[D]diante',
      '[Bm7]levar a [E4]luz para o ca[A]minho',
      '[D]cada encon[E]tro, cada ins[C#m7]tante',
      '[Bm7]ninguém vai [E]só, nin[A]guém sozinho',
    ],
  },
  {
    id: 'song-coming-hope',
    title: 'Esperança que Vem',
    key: 'Em',
    moments: ['entrance', 'final'],
    seasons: ['advent'],
    body: [
      '[Em]Na noite [C7M]longa a [G]vela ar[D]de',
      '[Am7]o povo es[B7]pera o ama[Em]nhecer',
      '[C]Vem, espe[D]rança, não tarde',
      '[B7]vem nos fazer re[Em]nascer',
    ],
  },
  {
    id: 'song-bethlehem-star',
    title: 'Estrela de Exemplo',
    key: 'C',
    moments: ['entrance', 'final'],
    themes: ['our_lady'],
    seasons: ['christmas'],
    body: [
      '[C]Brilha a es[C/E]trela no ca[F]minho',
      '[Dm7]os pastores [G]vão cantar',
      '[C]vem nascer o [G]meni[C]nho',
    ],
  },
  {
    id: MOCK_IDS.songs.guitarCircle,
    title: 'Roda de Violão de Exemplo',
    key: 'G',
    moments: [],
    themes: ['fellowship'],
    genres: ['mpb'],
    // Riff e dedilhado fictícios, para o interruptor "Mostrar riffs e dedilhados" (BR37).
    body: [
      '{c: Intro}',
      '[G] [Em] [C] [D]',
      '',
      '{c: Tab - Riff}',
      'e|-----------------|',
      'B|-----------------|',
      'G|-------0-2-0-----|',
      'D|---0-2-------2-0-|',
      'A|-----------------|',
      'E|-3---------------|',
      '',
      '[G]Canção de exemplo para a [Em]resenha',
      '[C]sem liturgia, só a [D]amizade [G]cantando',
      '',
      '{c: Dedilhado - Final}',
      'e|-------3-------3-|',
      'B|-----0-----0-----|',
      'G|---0-----0-------|',
      'D|-----------------|',
      'A|-----------------|',
      'E|-3-------3-------|',
    ],
  },
  {
    id: MOCK_IDS.songs.pending,
    title: 'Canção em Moderação',
    key: 'G',
    moments: ['entrance'],
    status: 'pending',
    submittedBy: MOCK_IDS.users.ana,
    body: ['[G]Contribuição de exemplo [C]aguardando', '[D]revisão de di[G]reitos'],
  },
  {
    id: MOCK_IDS.songs.removed,
    title: 'Cifra Retirada',
    key: 'C',
    moments: ['final'],
    status: 'removed',
    body: ['[C]Conteúdo retirado após de[G]núncia (exemplo)'],
  },
];

/** Versões de outra música, por outro artista ou com outra cifra (BR58). */
export const versionFixtures: readonly {
  readonly songId: string;
  readonly mainId: string;
  readonly kind: SheetKind;
}[] = [
  { songId: 'song-gratitude-choir', mainId: 'song-gratitude', kind: 'complete' },
  { songId: 'song-gratitude-simplified', mainId: 'song-gratitude', kind: 'simplified' },
  { songId: 'song-gratitude-riff', mainId: 'song-gratitude', kind: 'riff' },
];

export const songFixtures: readonly SongFixture[] = specs.map(toFixture);
