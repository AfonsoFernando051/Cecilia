import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const { expo } = JSON.parse(readFileSync('apps/mobile/app.json', 'utf8'));
const code = String(expo.android.versionCode);
const green = { status: 'completed', conclusion: 'success' };
const good = {
  TAG: `v${expo.version}`,
  TAG_TYPE: 'tag',
  CHANGES: '',
  ON_MAIN: '0',
  RUNS: JSON.stringify([green]),
  LAST_BUILD: String(expo.android.versionCode - 1),
  KEY_OK: '0',
  VERIFY: '0',
  SEND: '0',
  BUILT_CODE: code,
  BUILT_PACKAGE: 'br.com.cecilia',
  BUILT_API: 'https://appcecilia.com.br/api/v1',
  BUILT_ABIS: 'arm64-v8a armeabi-v7a',
};

/** Roda o script com as ferramentas de mentira: nada é compilado, assinado ou enviado. */
function release(t, change = {}, args = ['NOTES']) {
  const dir = mkdtempSync(join(tmpdir(), 'cecilia-android-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const file = (name, body = 'x') => {
    writeFileSync(join(dir, name), body);
    return join(dir, name);
  };
  const fake = (name, body) =>
    writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o700 });
  fake(
    'git',
    `case "$1 $2" in
 "fetch "*) ;;
 "describe "*) [[ -n "$TAG" ]] && echo "$TAG" ;;
 "cat-file "*) echo "$TAG_TYPE" ;;
 "status "*) echo -n "$CHANGES" ;;
 "merge-base "*) exit "$ON_MAIN" ;;
 "rev-parse "*) echo abc123 ;;
 "worktree add") echo "worktree $5"; mkdir -p "$4/apps/mobile" ;;
 "worktree remove") echo "worktree removed" ;;
 *) exit 2 ;;
esac`,
  );
  fake('gh', 'echo "$RUNS"');
  fake('keytool', 'exit "$KEY_OK"');
  fake(
    'pnpm',
    `echo "pnpm $*"
[[ "$*" == *prebuild* ]] || exit 0
[[ -f google-services.json ]] || exit 3
echo "env store=$CECILIA_STORE_BUILD mode=$EXPO_PUBLIC_API_MODE api=$EXPO_PUBLIC_API_URL web=$EXPO_PUBLIC_INVITATION_ORIGIN offline=$EXPO_PUBLIC_OFFLINE_DOWNLOADS google=$EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ios=\${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID-}"
mkdir -p android
cat > android/gradlew <<'G'
#!/bin/bash
echo "gradlew $*"
env | grep -c 'senha-secreta' | sed 's/^/secrets in build: /'
mkdir -p app/build/outputs/bundle/release && echo aab > app/build/outputs/bundle/release/app-release.aab
G
chmod +x android/gradlew`,
  );
  fake(
    'jarsigner',
    `echo "jarsigner $*"
[[ "$1" == -verify ]] && exit "$VERIFY"
while [[ $# -gt 0 ]]; do [[ "$1" == -signedjar ]] && echo signed > "$2"; shift; done; exit 0`,
  );
  fake(
    'java',
    `case "$*" in
 *validate*) ;;
 *versionCode*) echo "$BUILT_CODE" ;;
 *package*) echo "$BUILT_PACKAGE" ;;
 *) exit 2 ;;
esac`,
  );
  fake(
    'unzip',
    `case "$1" in
 -Z1) for abi in $BUILT_ABIS; do echo "base/lib/$abi/libapp.so"; echo "base/lib/$abi/libhermes.so"; done ;;
 *) echo "lixo $BUILT_API lixo" ;;
esac`,
  );
  fake(
    'node',
    `case "$2" in
 last-build) echo "$LAST_BUILD" ;;
 send) echo "send $(basename "$3")"; exit "$SEND" ;;
 *) exec "$NODE" "$@" ;;
esac`,
  );
  const result = spawnSync(
    'bash',
    ['scripts/release-android.sh', ...args.map((arg) => (arg === 'NOTES' ? file('n.txt') : arg))],
    {
      encoding: 'utf8',
      env: {
        PATH: `${bin}:/usr/bin:/bin`,
        NODE: process.execPath,
        TMPDIR: dir,
        ANDROID_HOME: dir,
        CECILIA_ANDROID_OUTPUT: join(dir, 'out'),
        CECILIA_GOOGLE_SERVICES: file('google.json'),
        CECILIA_BUNDLETOOL: file('bundletool.jar'),
        CECILIA_UPLOAD_KEYSTORE: file('upload.p12'),
        CECILIA_UPLOAD_KEY_ALIAS: 'upload',
        CECILIA_UPLOAD_KEYSTORE_PASSWORD: 'senha-secreta',
        CECILIA_PLAY_SERVICE_ACCOUNT: file('play.json'),
        ...good,
        ...change,
      },
    },
  );
  return { ...result, output: result.stdout + result.stderr };
}

test('builds from the tag in a separate copy, signs, checks and sends the draft', (t) => {
  const p = release(t);
  assert.equal(p.status, 0, p.output);
  assert.match(
    p.stdout,
    /worktree abc123[\s\S]*pnpm install --frozen-lockfile[\s\S]*prebuild --platform android[\s\S]*gradlew .*app:bundleRelease[\s\S]*jarsigner .*-signedjar[\s\S]*jarsigner -verify -strict[\s\S]*send cecilia-.*\.aab/,
  );
  assert.ok(p.stdout.includes(`cecilia-${expo.version}-${code}.aab`));
  assert.match(p.stdout, /worktree removed/);
});

test('always points at production, whatever the shell had', (t) => {
  const p = release(t, {
    EXPO_PUBLIC_API_URL: 'https://cecilia-homolog.fly.dev/api/v1',
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'outro',
  });
  assert.equal(p.status, 0, p.output);
  assert.match(
    p.stdout,
    /env store=1 mode=real api=https:\/\/appcecilia\.com\.br\/api\/v1 web=https:\/\/appcecilia\.com\.br offline=true google=\S+\.apps\.googleusercontent\.com ios=\n/,
  );
});

test('never shows the key password nor hands it to the build', (t) => {
  const p = release(t);
  assert.doesNotMatch(p.output, /senha-secreta/);
  assert.match(p.stdout, /secrets in build: 0/);
});

test('refuses before the build what would be refused after it', (t) => {
  for (const change of [
    { TAG: '' },
    { TAG: 'v0.0.1' },
    { TAG_TYPE: 'commit' },
    { CHANGES: ' M apps/mobile/app.json' },
    { ON_MAIN: '1' },
    { RUNS: '[]' },
    { RUNS: JSON.stringify([{ status: 'completed', conclusion: 'failure' }]) },
    { LAST_BUILD: code },
    { LAST_BUILD: '' },
    { KEY_OK: '1' },
    { ANDROID_HOME: '' },
    { CECILIA_GOOGLE_SERVICES: '/nao/existe' },
    { CECILIA_BUNDLETOOL: '' },
    { CECILIA_UPLOAD_KEYSTORE: '/nao/existe' },
    { CECILIA_UPLOAD_KEY_ALIAS: '' },
    { CECILIA_PLAY_SERVICE_ACCOUNT: '' },
  ]) {
    const p = release(t, change);
    assert.notEqual(p.status, 0, JSON.stringify(change));
    assert.match(p.stderr, /recusad|inválida/, JSON.stringify(change));
    assert.doesNotMatch(p.stdout, /pnpm|jarsigner|send/, JSON.stringify(change));
  }
  assert.notEqual(release(t, {}, []).status, 0);
  assert.notEqual(release(t, {}, ['/nao/existe.txt']).status, 0);
});

test('sends nothing when the built bundle is not the expected one', (t) => {
  for (const change of [
    { VERIFY: '1' },
    { BUILT_CODE: '1' },
    { BUILT_PACKAGE: 'br.com.outro' },
    { BUILT_API: 'https://cecilia-homolog.fly.dev/api/v1' },
  ]) {
    const p = release(t, change);
    assert.notEqual(p.status, 0, JSON.stringify(change));
    assert.doesNotMatch(p.stdout, /send/, JSON.stringify(change));
    assert.match(p.stdout, /worktree removed/);
  }
});

test('builds only for the processors of phones, and refuses a bundle with others', (t) => {
  assert.match(release(t).stdout, /gradlew .*-PreactNativeArchitectures=arm64-v8a,armeabi-v7a /);
  for (const BUILT_ABIS of ['arm64-v8a armeabi-v7a x86 x86_64', 'arm64-v8a', '']) {
    const p = release(t, { BUILT_ABIS });
    assert.equal(p.status, 1, p.output);
    assert.match(p.stderr, /processadores/);
    assert.doesNotMatch(p.stdout, /send cecilia/);
  }
});

test('explains how to send again without building again', (t) => {
  const p = release(t, { SEND: '1' });
  assert.notEqual(p.status, 0);
  assert.match(p.stderr, /play-store\.mjs send .*\.aab/);
});

test('builds without Play access when the last build is informed, and sends nothing', (t) => {
  const last = { CECILIA_PLAY_SERVICE_ACCOUNT: '', CECILIA_LAST_BUILD: good.LAST_BUILD };
  const p = release(t, last, ['--build-only']);
  assert.equal(p.status, 0, p.output);
  assert.doesNotMatch(p.stdout, /send/);
  assert.notEqual(release(t, { ...last, CECILIA_LAST_BUILD: '' }, ['--build-only']).status, 0);
});
