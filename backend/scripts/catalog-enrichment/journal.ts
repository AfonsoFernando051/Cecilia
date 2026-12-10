import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { normalizeSearchText } from '@missa/domain';
import { SearchPaused, type Credit, type Provider } from './providers';

export type SearchKind =
  | Provider
  | 'youtube-channel'
  | 'youtube-uploads'
  | 'youtube-profile'
  | 'youtube-video'
  | 'youtube-handle';
/** O que gasta uma das buscas diárias do YouTube; listar vídeos não gasta. */
const budgeted: readonly SearchKind[] = ['youtube', 'youtube-channel'];
import { BatchError } from './proposals';

const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export type Lookup =
  { state: 'searched'; candidates: unknown } | { state: 'pending'; note: string };
export function pending(note: string): Lookup {
  return { state: 'pending', note };
}
export class SearchJournal {
  private readonly db: DatabaseSync;
  private readonly failures = new Map<SearchKind, string>();
  constructor(
    file: string,
    private readonly now = Date.now,
    private readonly limit = 100,
  ) {
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA busy_timeout = 20000;
      CREATE TABLE IF NOT EXISTS searches (key TEXT PRIMARY KEY, candidates TEXT, done INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, used INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS cooldown (provider TEXT PRIMARY KEY, until INTEGER NOT NULL)`);
  }
  close() {
    this.db.close();
  }
  /** Guarda as respostas, não a escolha: a regra de correspondência pode mudar sem nova busca. */
  async lookup(
    provider: SearchKind,
    song: Credit,
    search?: () => Promise<unknown[]>,
  ): Promise<Lookup> {
    const key = createHash('sha256')
      .update(
        JSON.stringify([
          provider,
          normalizeSearchText(song.title),
          normalizeSearchText(song.artist),
        ]),
      )
      .digest('hex');
    const cached = this.db.prepare('SELECT done,candidates FROM searches WHERE key=?').get(key);
    if (cached)
      return cached.done
        ? { state: 'searched', candidates: JSON.parse(String(cached.candidates)) }
        : pending('consulta interrompida, verificar manualmente');
    if (!search) return pending('aguardando credenciais');
    const failure = this.failures.get(provider);
    if (failure) return pending(failure);
    const day = pacific.format(this.now());
    const pause = this.db.prepare('SELECT until FROM cooldown WHERE provider=?').get(provider);
    if (pause && Number(pause.until) > this.now())
      return pending('limite temporário até ' + new Date(Number(pause.until)).toISOString());
    this.db.exec('BEGIN IMMEDIATE');
    try {
      if (budgeted.includes(provider)) {
        const count = this.db.prepare('SELECT used FROM daily WHERE day=?').get(day);
        if (Number(count?.used ?? 0) >= this.limit) {
          this.db.exec('ROLLBACK');
          return pending('cota diária do YouTube');
        }
        this.db
          .prepare('INSERT INTO daily VALUES (?,1) ON CONFLICT(day) DO UPDATE SET used=used+1')
          .run(day);
      }
      this.db.prepare('INSERT INTO searches VALUES (?,NULL,0)').run(key);
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    try {
      const candidates = await search();
      this.db
        .prepare('UPDATE searches SET done=1,candidates=? WHERE key=?')
        .run(JSON.stringify(candidates), key);
      return { state: 'searched', candidates };
    } catch (error) {
      if (error instanceof SearchPaused) {
        this.db.exec('BEGIN IMMEDIATE');
        try {
          if (error.reason === 'quota')
            this.db.prepare('UPDATE daily SET used=? WHERE day=?').run(this.limit, day);
          else
            this.db
              .prepare('INSERT OR REPLACE INTO cooldown VALUES (?,?)')
              .run(provider, this.now() + error.seconds * 1000);
          this.db.prepare('DELETE FROM searches WHERE key=?').run(key);
          this.db.exec('COMMIT');
        } catch (e) {
          this.db.exec('ROLLBACK');
          throw e;
        }
        return pending(
          error.reason === 'quota' ? 'cota diária do YouTube' : 'aguardando Retry-After',
        );
      }
      // HTTP recusado pode ser retomado. Queda sem resposta tem resultado incerto.
      if (error instanceof BatchError) this.db.prepare('DELETE FROM searches WHERE key=?').run(key);
      const message =
        error instanceof BatchError
          ? error.message
          : 'resposta interrompida ou inválida, verificar a consulta';
      this.failures.set(provider, message);
      return pending(message);
    }
  }
}
