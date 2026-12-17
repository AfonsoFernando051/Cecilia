import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { startHarness } from './harness';

it('counts published duplicate groups without revealing or modifying songs', async () => {
  const api = await startHarness();
  try {
    await api.database.query(`INSERT INTO songs (title,artist,status,search_text) VALUES
 ('Teste A','Á B','published','x'),('TESTE   A','a b','published','x'),
 ('Teste A','A B','published','x'),('Teste A','A B','pending','x'),
 ('Teste','A A B','published','x')`);
    const sql = readFileSync(new URL('../scripts/catalog-duplicates.sql', import.meta.url), 'utf8');
    const report = await api.database.query(sql);
    expect(report.rows).toEqual([
      { published: 4, duplicate_groups: 1, affected: 3, largest_group: 3 },
    ]);
  } finally {
    await api.stop();
  }
}, 30000);
