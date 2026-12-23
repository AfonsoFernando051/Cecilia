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
      {
        published: 4,
        duplicate_groups: 1,
        affected: 3,
        largest_group: 3,
        identical_groups: 0,
        different_groups: 0,
        incomplete_groups: 1,
      },
    ]);
  } finally {
    await api.stop();
  }
}, 30000);

it('compares the latest published sheet and key within each duplicate group', async () => {
  const api = await startHarness();
  try {
    await api.database.query(`INSERT INTO songs (title,artist,status,search_text)
      SELECT title,'Teste','published',label FROM (VALUES
      ('A','a1'),('A','a2'),('B','b1'),('B','b2'),('C','c1'),('C','c2')) AS data(title,label)`);
    await api.database
      .query(`INSERT INTO song_versions (song_id,revision,chordpro,original_key,status)
      SELECT id,1,CASE WHEN search_text IN ('a1','b1') THEN '[G]' ELSE '[C]' END,
        CASE WHEN search_text='c1' THEN 'G' ELSE 'C' END,'published' FROM songs`);
    await api.database
      .query(`INSERT INTO song_versions (song_id,revision,chordpro,original_key,status)
      SELECT id,2,'[C]','C','published' FROM songs WHERE search_text='a1'
      UNION ALL SELECT id,3,'[D]','D','pending' FROM songs WHERE search_text='a1'`);
    const sql = readFileSync(new URL('../scripts/catalog-duplicates.sql', import.meta.url), 'utf8');
    expect((await api.database.query(sql)).rows).toEqual([
      {
        published: 6,
        duplicate_groups: 3,
        affected: 6,
        largest_group: 2,
        identical_groups: 1,
        different_groups: 2,
        incomplete_groups: 0,
      },
    ]);
  } finally {
    await api.stop();
  }
}, 30000);
