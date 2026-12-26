import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { LITURGICAL_MOMENTS, SONG_THEMES } from '@missa/domain';
import { ptBR } from '@missa/i18n';
import { z } from 'zod';
import { BatchError, decodeCsv, encodeCsv, validate, type Proposal } from './proposals';
import type { SearchJournal } from './journal';
import { collectUploads } from './channels';
import { playableVideos } from './videos';
import { canMatch, choose, type RecordingSearch, type Provider, type Video } from './providers';

const snapshot = z.object({
  id: z.uuid(),
  versionId: z.string().min(1),
  title: z.string(),
  artist: z.string(),
  themes: z.array(z.enum(SONG_THEMES)),
  moments: z.array(z.enum(LITURGICAL_MOMENTS)),
  youtube: z.string().nullable(),
  spotify: z.string().nullable(),
});
export type Snapshot = z.infer<typeof snapshot>;
export function localTarget(env: NodeJS.ProcessEnv) {
  const url = new URL(env.DATABASE_URL ?? 'file:///');
  if (
    env.NODE_ENV === 'production' ||
    [
      'PGHOST',
      'PGHOSTADDR',
      'PGPORT',
      'PGDATABASE',
      'PGUSER',
      'PGOPTIONS',
      'PGSERVICE',
      'PGSERVICEFILE',
    ].some((k) => Boolean(env[k])) ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.search ||
    /prod/i.test(decodeURIComponent(url.pathname)) ||
    url.pathname.length < 2
  )
    throw new BatchError(
      'Esta rotina exige um banco local de desenvolvimento identificado na DATABASE_URL.',
    );
  return url;
}
export function atomicWrite(file: string, contents: string) {
  const temp = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temp, contents, { flag: 'wx', mode: 0o600, flush: true });
  renameSync(temp, file);
}
export async function selectBatch(pool: Pool, exclude: string[], limit: number) {
  // Os grupos só diversificam a amostra. A decisão editorial é registrada no CSV.
  const { rows } = await pool.query<Snapshot>(
    `
    WITH candidates AS (
      SELECT s.id,s.title,s.artist,s.themes,s.moments,s.youtube_url AS youtube,s.spotify_url AS spotify,
             v.id AS "versionId",
             CASE WHEN s.youtube_url IS NOT NULL OR s.spotify_url IS NOT NULL OR cardinality(themes)>0 THEN 'parcial'
                  WHEN lower(title) ~ 'cordeiro|piedade|penitencial|kyrie' THEN 'rito'
                  WHEN lower(title) ~ 'salmo|aleluia|aclamação' THEN 'palavra'
                  WHEN lower(title) ~ 'ofertório|comunhão|oferendas' THEN 'mesa'
                  WHEN lower(title) ~ 'maria|senhora|virgem' THEN 'mariano'
                  WHEN lower(title) ~ 'espírito|pentecostes' THEN 'espirito'
                  WHEN lower(title) ~ 'adora' THEN 'adoracao'
                  WHEN lower(title) ~ 'danç|alegria|animar' THEN 'animacao'
                  WHEN artist LIKE '%/%' THEN 'credito'
                  ELSE 'geral' END AS grupo
      FROM songs s JOIN LATERAL (SELECT id FROM song_versions WHERE song_id=s.id AND status='published' AND kind='complete' ORDER BY revision DESC LIMIT 1) v ON true
      WHERE s.status='published' AND NOT(s.id=ANY($1::uuid[]))
    ) SELECT id,title,artist,themes,moments,youtube,spotify,"versionId" FROM candidates
      ORDER BY row_number() OVER(PARTITION BY grupo ORDER BY md5(id::text)), md5(id::text) LIMIT $2`,
    [exclude, limit],
  );
  return rows;
}
export function manifest(dir: string) {
  return z.array(snapshot).parse(JSON.parse(readFileSync(join(dir, 'amostra.json'), 'utf8')));
}
export async function prepare(
  root: string,
  batch: string,
  load: (exclude: string[]) => Promise<Snapshot[]>,
) {
  const dir = join(root, batch);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  if (!existsSync(join(dir, 'amostra.json'))) {
    const prior = readdirSync(root, { withFileTypes: true }).filter(
      (e) => e.isDirectory() && existsSync(join(root, e.name, 'amostra.json')),
    );
    const excluded = prior.flatMap((e) => manifest(join(root, e.name)).map((s) => s.id));
    atomicWrite(join(dir, 'amostra.json'), JSON.stringify(await load(excluded), null, 2));
  }
  const songs = manifest(dir);
  const file = join(dir, 'classificacao.csv');
  if (!existsSync(file))
    atomicWrite(
      file,
      encodeCsv(
        songs.map((s) => ({
          id: s.id,
          título: s.title,
          artista: s.artist,
          youtube: s.youtube ?? '',
          spotify: s.spotify ?? '',
          categorias: s.themes.map((k) => ptBR.themes[k]).join('|'),
          momentos: s.moments.map((k) => ptBR.moments[k]).join('|'),
          confiança: 'baixa',
          motivo: 'A classificar.',
        })),
      ),
    );
  return songs.length;
}
export function readApproved(dir: string, file: string) {
  const songs = new Map(manifest(dir).map((s) => [s.id, s]));
  return decodeCsv(readFileSync(file, 'utf8')).map((row) => {
    const original = songs.get(row.id);
    if (!original || original.title !== row.título || original.artist !== row.artista)
      throw new BatchError('Linha alheia ao lote ou identidade divergente: ' + row.id);
    validate(row);
    return { row, original };
  });
}
const counts = () => ({ found: 0, missing: 0, pending: 0, existing: 0 });
export async function propose(dir: string, api: RecordingSearch, journal: SearchJournal) {
  const summary = { processadas: 0, revisar: 0, youtube: counts(), spotify: counts() };
  const entries = readApproved(dir, join(dir, 'classificacao.csv')).map((entry) => ({
    ...entry,
    found: {} as Record<Provider, Recording>,
  }));
  const uploads = await collectUploads(
    entries.map((entry) => entry.original),
    journal,
  );
  const resolve = async (provider: Provider, list: typeof entries) => {
    for (const entry of list) {
      const listed = provider === 'youtube' ? uploads.videosFor(entry.original) : [];
      const result = await resolveRecording(provider, entry.original, api, journal, listed);
      summary[provider][result.state]++;
      entry.found[provider] = result;
    }
  };
  // A cota do YouTube é curta: primeiro o que o Spotify confirmou e não tem canal listado.
  // A do Spotify também: primeiro as gravações já confirmadas no canal do artista.
  const confirmed = (entry: (typeof entries)[number]) => {
    const videos = uploads.videosFor(entry.original);
    return Number(videos.length > 0 && Boolean(choose('youtube', entry.original, videos)));
  };
  await resolve(
    'spotify',
    [...entries].sort((a, b) => confirmed(b) - confirmed(a)),
  );
  const priority = (entry: (typeof entries)[number]) =>
    (entry.found.spotify.url ? 2 : 0) + (uploads.hasChannel(entry.original) ? 0 : 1);
  await resolve(
    'youtube',
    [...entries].sort((a, b) => priority(b) - priority(a)),
  );
  const rows: Proposal[] = entries.map(({ row, found }) => {
    if (row.confiança === 'baixa') summary.revisar++;
    summary.processadas++;
    return {
      ...row,
      youtube: found.youtube.url ?? '',
      spotify: found.spotify.url ?? '',
      motivo: [
        row.motivo,
        'YouTube — ' + found.youtube.note + '.',
        'Spotify — ' + found.spotify.note + '.',
      ].join(' '),
    };
  });
  atomicWrite(join(dir, 'propostas.csv'), encodeCsv(rows));
  return summary;
}
interface Recording {
  state: 'found' | 'missing' | 'pending' | 'existing';
  url: string | null;
  note: string;
}
async function resolveRecording(
  p: Provider,
  song: Snapshot,
  api: RecordingSearch,
  journal: SearchJournal,
  listed: unknown[],
): Promise<Recording> {
  if (song[p]) return { state: 'existing', url: song[p], note: 'já preenchido' };
  if (!canMatch(p, song))
    return {
      state: 'missing',
      url: null,
      note: 'não buscado: crédito sem intérprete identificável',
    };
  // No YouTube, o título não basta: o vídeo também precisa tocar e ter duração de música.
  let unchecked = false;
  const accept = async (candidates: unknown) => {
    if (p !== 'youtube') return choose(p, song, candidates);
    const checked = await playableVideos(song, candidates as Video[], journal, api);
    unchecked ||= checked.unchecked;
    return choose(p, song, checked.playable);
  };
  const found = (url: string): Recording => ({
    state: 'found',
    url,
    note: 'título e artista correspondentes',
  });
  const official = listed.length ? await accept(listed) : null;
  if (official) return found(official);
  const searched = await journal.lookup(p, song, api.available(p) ? () => api[p](song) : undefined);
  if (searched.state === 'pending') return { ...searched, url: null };
  const url = await accept(searched.candidates);
  if (url) return found(url);
  return unchecked
    ? { state: 'pending', url: null, note: 'vídeo ainda não conferido' }
    : { state: 'missing', url: null, note: 'sem correspondência segura de título e intérprete' };
}
