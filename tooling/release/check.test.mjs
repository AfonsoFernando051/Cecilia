import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

function run(args, env) {
  return spawnSync(process.execPath, args, {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...env },
  });
}
const web = {
  NEXT_OUTPUT: 'standalone',
  NEXT_PUBLIC_API_MODE: 'real',
  API_PROXY_TARGET: 'http://api.internal:3001',
};
for (const change of [
  { NEXT_PUBLIC_API_MODE: '' },
  { NEXT_PUBLIC_API_MODE: 'demo' },
  ...['file:///tmp', 'http://key:secret@host', 'https://host/path', 'https://host/?secret'].map(
    (API_PROXY_TARGET) => ({ API_PROXY_TARGET }),
  ),
]) {
  test('refuses unsafe standalone config ' + Object.keys(change)[0], () => {
    const result = run(['apps/web/next.config.mjs'], { ...web, ...change });
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stderr, /secret/);
  });
}
test('allows internal HTTP proxy and local demo', () => {
  for (const env of [web, {}]) assert.equal(run(['apps/web/next.config.mjs'], env).status, 0);
});
const mobile = {
  EXPO_PUBLIC_API_MODE: 'real',
  EXPO_PUBLIC_API_URL: 'https://app.example.org/api/v1',
  EXPO_PUBLIC_OFFLINE_DOWNLOADS: 'true',
};
for (const [component, env] of [
  ['web', web],
  ['mobile', mobile],
]) {
  test(component + ' preflight distinguishes release configuration from defaults', () => {
    const args = ['tooling/release/check.mjs', component];
    assert.equal(run(args, env).status, 0);
    assert.equal(run(args, {}).status, 1);
  });
}
test('rejects mobile cleartext, local, credentials and disabled offline', () => {
  for (const change of [
    { EXPO_PUBLIC_OFFLINE_DOWNLOADS: '' },
    ...[
      'http://app.example.org/api/v1',
      'https://localhost/api/v1',
      'https://key:secret@example.org/api/v1',
      'https://app.example.org/',
    ].map((EXPO_PUBLIC_API_URL) => ({ EXPO_PUBLIC_API_URL })),
  ]) {
    const result = run(['tooling/release/check.mjs', 'mobile'], { ...mobile, ...change });
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stderr, /secret/);
  }
});
test('API preflight rejects incomplete settings without exposing values', () => {
  const r = run(['tooling/release/check.mjs', 'api'], { DATABASE_URL: 'secret' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Configuração inválida/);
  assert.doesNotMatch(r.stderr, /secret/);
});
test('API checks the real production schema and recovery origin', async () => {
  const { generateKeyPairSync } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const env = {
    DATABASE_URL: 'postgresql://db.internal/app',
    AUTH_ISSUER: 'https://api.example.org',
    AUTH_AUDIENCE: 'app',
    AUTH_SIGNING_KEY: JSON.stringify(privateKey.export({ format: 'jwk' })),
    WEB_ORIGINS: 'https://app.example.org',
    PASSWORD_RESET_URL: 'https://app.example.org/reset-password',
    SMTP_URL: 'smtps://smtp.example.org:465',
    MAIL_FROM: 'test@example.org',
  };
  const args = ['tooling/release/check.mjs', 'api'];
  assert.equal(run(args, env).status, 0);
  assert.equal(
    run(args, { ...env, PASSWORD_RESET_URL: 'https://other.example.org/reset-password' }).status,
    1,
  );
});

test('homologation ships the web tuner', () => {
  const config = readFileSync(new URL('../../apps/web/fly.toml', import.meta.url), 'utf8');
  const args = config.split('[build.args]')[1]?.split('[')[0];
  assert.match(args ?? '', /^\s*NEXT_PUBLIC_TUNER\s*=\s*"on"\s*$/m);
});

test('iOS preflight checks Google only when enabled and keeps the mobile checks', () => {
  const args = ['tooling/release/check.mjs', 'ios'];
  const webId = { EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '123-web.apps.googleusercontent.com' };
  const iosId = { EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: '123-ios.apps.googleusercontent.com' };
  assert.equal(run(args, mobile).status, 0);
  assert.equal(run(args, { ...mobile, ...webId, ...iosId }).status, 0);
  for (const change of [webId, iosId, { EXPO_PUBLIC_API_URL: 'http://localhost/api/v1' }]) {
    assert.equal(run(args, { ...mobile, ...change }).status, 1);
  }
});

test('keeps local catalog backups, logs and Android packages out of the Docker build context', () => {
  const exclusions = readFileSync(new URL('../../.dockerignore', import.meta.url), 'utf8').split(
    /\r?\n/,
  );
  for (const pattern of ['backend/.catalog-enrichment', '**/*.log', '**/*.apk', '**/*.aab']) {
    assert.ok(exclusions.includes(pattern), pattern);
  }
});

test('store preflight binds the release to approved origins and a fresh build number', () => {
  const settings = {
    ...mobile,
    CECILIA_STORE_BUILD: '1',
    CECILIA_STORE_API_ORIGIN: 'https://app.example.org',
    CECILIA_STORE_WEB_ORIGIN: 'https://example.org',
    EXPO_PUBLIC_INVITATION_ORIGIN: 'https://example.org',
    CECILIA_LAST_BUILD: '1',
  };
  const args = ['tooling/release/check.mjs', 'store'];
  assert.equal(run(args, settings).status, 0);
  for (const change of [
    { CECILIA_LAST_BUILD: '999999' },
    { CECILIA_LAST_BUILD: '' },
    { CECILIA_STORE_BUILD: '' },
    { EXPO_PUBLIC_API_URL: 'https://another.example.org/api/v1' },
    { EXPO_PUBLIC_INVITATION_ORIGIN: 'https://another.example.org' },
    { EXPO_PUBLIC_OFFLINE_DOWNLOADS: 'false' },
    {
      CECILIA_STORE_API_ORIGIN: 'https://cecilia-homolog.fly.dev',
      EXPO_PUBLIC_API_URL: 'https://cecilia-homolog.fly.dev/api/v1',
    },
    {
      CECILIA_STORE_WEB_ORIGIN: 'https://cecilia-homolog.fly.dev',
      EXPO_PUBLIC_INVITATION_ORIGIN: 'https://cecilia-homolog.fly.dev',
    },
  ])
    assert.equal(run(args, { ...settings, ...change }).status, 1);
});

test('keeps database backups and private certificate bundles out of Docker builds', () => {
  const exclusions = readFileSync('.dockerignore', 'utf8').split(/\r?\n/);
  for (const pattern of ['**/*.dump', '**/*.backup', '**/*.sql.gz', '**/*.pfx'])
    assert.ok(exclusions.includes(pattern), pattern);
});

test('rejects an empty invitation origin that disables Android links in Expo', () => {
  const args = ['tooling/release/check.mjs', 'mobile'];
  assert.equal(run(args, { ...mobile, EXPO_PUBLIC_INVITATION_ORIGIN: '' }).status, 1);
  assert.equal(run(args, mobile).status, 0);
  assert.equal(
    run(args, { ...mobile, EXPO_PUBLIC_INVITATION_ORIGIN: 'https://example.org' }).status,
    0,
  );
});
