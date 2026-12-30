import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { highestBuild, openPlayStore, sendDraft } from './play-store.mjs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const account = {
  client_email: 'release@example.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
};
const live = { name: '1.3.0', versionCodes: ['6'], status: 'completed' };
const draftOf = (versionCode) => ({
  bundle: Buffer.from('aab'),
  versionCode,
  versionName: '1.5.0',
  track: 'alpha',
  notes: 'Novidades da versão.',
});

/** Google Play de mentira: só o que foi confirmado com `commit` passa a valer. */
function fakePlay({ tracks = [{ track: 'alpha', releases: [live] }], bundles = [6], reads } = {}) {
  const state = { tracks, commits: 0, deleted: 0, uploads: [], assertion: '' };
  let pending = null;
  const reply = (body, status = 200) => new Response(JSON.stringify(body), { status });
  async function request(url, { method = 'GET', body, headers } = {}) {
    const { pathname, searchParams } = new URL(url);
    if (url === 'https://oauth2.googleapis.com/token') {
      state.assertion = new URLSearchParams(body).get('assertion');
      return reply({ access_token: 'token' });
    }
    if (headers.authorization !== 'Bearer token') return reply({}, 401);
    if (method === 'POST' && pathname.endsWith('/edits')) {
      pending = structuredClone(state.tracks);
      return reply({ id: 'e1' });
    }
    if (method === 'DELETE') {
      state.deleted += 1;
      return new Response(null, { status: 204 });
    }
    if (pathname.startsWith('/upload/') && searchParams.get('uploadType') === 'media') {
      state.uploads.push(Buffer.from(body).toString());
      return reply({ versionCode: reads ?? 7 });
    }
    if (pathname.endsWith('/bundles')) {
      return reply(
        bundles.length ? { bundles: bundles.map((versionCode) => ({ versionCode })) } : {},
      );
    }
    if (pathname.endsWith('/tracks')) return reply({ tracks: pending });
    if (method === 'PUT' && pathname.endsWith('/tracks/alpha')) {
      pending = pending.map((track) => (track.track === 'alpha' ? JSON.parse(body) : track));
      return reply({});
    }
    if (pathname.endsWith('/edits/e1:commit')) {
      state.tracks = pending;
      state.commits += 1;
      return reply({ id: 'e1' });
    }
    return reply({ error: { message: `sem rota: ${method} ${pathname}` } }, 404);
  }
  return { state, request };
}
const open = (play) =>
  openPlayStore({ account, packageName: 'br.com.cecilia', request: play.request, now: () => 1000 });

test('identifies itself with a signed assertion limited to the Play API', async () => {
  const play = fakePlay();
  await open(play);
  const [header, claims, signature] = play.state.assertion.split('.');
  assert.ok(
    verify('RSA-SHA256', `${header}.${claims}`, publicKey, Buffer.from(signature, 'base64url')),
  );
  assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url')), {
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: 1,
    exp: 3601,
  });
});

test('finds the highest build among bundles and tracks, and changes nothing', async () => {
  const play = fakePlay({
    bundles: [5, 6],
    tracks: [
      { track: 'alpha', releases: [{ versionCodes: ['8'], status: 'halted' }] },
      { track: 'beta' },
    ],
  });
  assert.equal(await highestBuild(await open(play), 'alpha'), 8);
  assert.equal(play.state.commits, 0);
  assert.equal(play.state.deleted, 1);
});

test('reports zero when nothing was ever sent', async () => {
  const play = fakePlay({ bundles: [], tracks: [{ track: 'alpha' }] });
  assert.equal(await highestBuild(await open(play), 'alpha'), 0);
});

test('sends a draft and keeps the release testers already have', async () => {
  const play = fakePlay();
  await sendDraft(await open(play), draftOf(7));
  assert.deepEqual(play.state.uploads, ['aab']);
  assert.deepEqual(play.state.tracks, [
    {
      track: 'alpha',
      releases: [
        live,
        {
          name: '7 (1.5.0)',
          versionCodes: ['7'],
          status: 'draft',
          releaseNotes: [{ language: 'pt-BR', text: 'Novidades da versão.' }],
        },
      ],
    },
  ]);
});

for (const [reason, options, change, message] of [
  ['production', {}, { track: 'production' }, /só envia a faixas de teste/],
  ['an unknown track', {}, { track: 'equipe' }, /"equipe" não existe.*alpha/],
  [
    'a track with a draft in progress',
    { tracks: [{ track: 'alpha', releases: [live, { status: 'draft' }] }] },
    {},
    /já tem um rascunho/,
  ],
  ['notes over the store limit', {}, { notes: 'a'.repeat(501) }, /500/],
  ['empty notes', {}, { notes: ' \n' }, /500/],
  ['a bundle with another build number', { reads: 9 }, {}, /9.*7/],
]) {
  test(`publishes nothing with ${reason}`, async () => {
    const play = fakePlay(options);
    const store = await open(play);
    await assert.rejects(sendDraft(store, { ...draftOf(7), ...change }), message);
    assert.equal(play.state.commits, 0);
  });
}

test('checks the track before the long build', async () => {
  const store = await open(fakePlay());
  await assert.rejects(highestBuild(store, 'production'), /só envia a faixas de teste/);
  await assert.rejects(highestBuild(store, 'equipe'), /não existe/);
});

test('explains a refusal from Google without leaking the key or the token', async () => {
  const request = async () =>
    new Response(JSON.stringify({ error: { message: 'The caller does not have permission' } }), {
      status: 403,
    });
  await assert.rejects(
    openPlayStore({ account, packageName: 'br.com.cecilia', request, now: () => 0 }),
    (error) => {
      assert.match(error.message, /403.*The caller does not have permission/);
      assert.doesNotMatch(error.message, /PRIVATE KEY|Bearer/);
      return true;
    },
  );
});

test('refuses an unreadable key file without printing its content', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'cecilia-play-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const key = join(dir, 'key.json');
  writeFileSync(key, 'segredo-da-chave');
  const result = spawnSync(process.execPath, ['tooling/release/play-store.mjs', 'last-build'], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, CECILIA_PLAY_SERVICE_ACCOUNT: key },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /chave da conta de serviço/);
  assert.doesNotMatch(result.stderr, /segredo/);
});
