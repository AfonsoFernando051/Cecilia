import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

/** Roda a rotina com o banco, a criptografia e o armazenamento de mentira. */
function backup(t, change = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cecilia-backup-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const bin = join(root, 'bin');
  const work = join(root, 'work');
  for (const directory of [bin, work]) mkdirSync(directory);
  const calls = join(root, 'calls');
  const fake = (name, body) =>
    writeFileSync(join(bin, name), `#!/bin/bash\necho "${name} $*" >>"$CALLS"\n${body}\n`, {
      mode: 0o700,
    });
  fake(
    'pg_dump',
    // Como o de verdade: só aceita o endereço completo como argumento, nunca por PGDATABASE.
    '[[ "$FAIL" = pg_dump || "$*" != *"--dbname=$DATABASE_URL"* ]] && exit 1\nfor a; do [[ $a = --file=* ]] && echo dados >"${a#--file=}"; done; exit 0',
  );
  fake('pg_restore', '[[ "$FAIL" != pg_restore ]]');
  fake(
    'age',
    '[[ "$FAIL" = age ]] && exit 1\nwhile [[ $# -gt 0 ]]; do [[ $1 = --output ]] && echo cifrado >"$2"; shift; done; exit 0',
  );
  fake('rclone', '[[ "$FAIL" != "rclone $1" ]]');
  const p = spawnSync('bash', ['ops/backup/backup.sh'], {
    encoding: 'utf8',
    env: {
      PATH: `${bin}:/usr/bin:/bin`,
      TMPDIR: work,
      CALLS: calls,
      FAIL: '',
      DATABASE_URL: 'postgresql://pessoa:segredo-do-banco@db.example.test/cecilia',
      BACKUP_PUBLIC_KEY: 'age1chavepublica',
      BUCKET_NAME: 'copias',
      AWS_ACCESS_KEY_ID: 'id-de-teste',
      AWS_SECRET_ACCESS_KEY: 'segredo-do-armazenamento',
      ...change,
    },
  });
  return {
    ...p,
    calls: existsSync(calls) ? readFileSync(calls, 'utf8') : '',
    left: readdirSync(work),
  };
}

test('checks the dump, encrypts it, uploads it and only then drops the old copies', (t) => {
  const p = backup(t);
  assert.equal(p.status, 0, p.stderr);
  assert.match(
    p.calls,
    /pg_dump [\s\S]*pg_restore --list[\s\S]*age --encrypt --recipient age1chavepublica[\s\S]*rclone copyto \S+\.age copias:copias\/cecilia-\d{8}T\d{6}Z\.dump\.age[\s\S]*rclone delete --min-age 30d/,
  );
});

test('a failure at any step fails the routine and keeps the older copies', (t) => {
  for (const FAIL of ['pg_dump', 'pg_restore', 'age', 'rclone copyto']) {
    const p = backup(t, { FAIL });
    assert.notEqual(p.status, 0, FAIL);
    assert.doesNotMatch(p.calls, /rclone delete/, FAIL);
  }
});

test('leaves no copy behind and writes no secret in the log', (t) => {
  for (const FAIL of ['', 'age']) {
    const p = backup(t, { FAIL });
    assert.deepEqual(p.left, []);
    assert.doesNotMatch(p.stdout + p.stderr, /segredo/);
  }
  const others = backup(t).calls.replace(/^pg_dump .*$/m, '');
  assert.doesNotMatch(others, /segredo/);
});

test('refuses to run without the encryption key', (t) => {
  const p = backup(t, { BACKUP_PUBLIC_KEY: '' });
  assert.notEqual(p.status, 0);
  assert.equal(p.calls, '');
});
