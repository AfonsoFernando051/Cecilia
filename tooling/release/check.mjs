import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import guard from '../../apps/mobile/release-guard.cjs';

function publicUrl(value) {
  const url = new URL(value);
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    /(^|\.)localhost\.?$|^127\.|^0\.0\.0\.0$|^\[::1\]$/i.test(url.hostname)
  )
    throw new Error();
  return url;
}

function mobile() {
  const api = publicUrl(env.EXPO_PUBLIC_API_URL);
  const invitation = publicUrl(env.EXPO_PUBLIC_INVITATION_ORIGIN ?? api.origin);
  return (
    env.EXPO_PUBLIC_API_MODE === 'real' &&
    env.EXPO_PUBLIC_OFFLINE_DOWNLOADS === 'true' &&
    /^\/api\/v1\/?$/.test(api.pathname) &&
    invitation.pathname === '/' &&
    !invitation.port
  );
}

function store() {
  if (!mobile() || env.CECILIA_STORE_BUILD !== '1') return false;
  const { expo } = JSON.parse(
    readFileSync(new URL('../../apps/mobile/app.json', import.meta.url), 'utf8'),
  );
  const build = expo.android.versionCode;
  const api = publicUrl(env.EXPO_PUBLIC_API_URL);
  const web = publicUrl(env.EXPO_PUBLIC_INVITATION_ORIGIN);
  return (
    /^\d+\.\d+\.\d+$/.test(expo.version) &&
    Number.isSafeInteger(build) &&
    build > 0 &&
    build <= 2100000000 &&
    expo.ios.buildNumber === String(build) &&
    /^(0|[1-9]\d*)$/.test(env.CECILIA_LAST_BUILD ?? '') &&
    build > Number(env.CECILIA_LAST_BUILD) &&
    api.origin === env.CECILIA_STORE_API_ORIGIN &&
    web.origin === env.CECILIA_STORE_WEB_ORIGIN &&
    [api, web].every(
      (url) =>
        !url.hostname.endsWith('.') &&
        !['cecilia-homolog.fly.dev', 'cecilia-api-homolog.fly.dev'].includes(url.hostname),
    )
  );
}

async function check(component) {
  switch (component) {
    case 'store':
      return store();
    case 'web':
      await import('../../apps/web/next.config.mjs');
      return env.NEXT_OUTPUT === 'standalone' && env.NEXT_PUBLIC_API_MODE === 'real';
    case 'ios':
      return mobile() && guard.validIosGoogleSettings(env);
    case 'mobile':
      return mobile();
    case 'api':
      return (
        spawnSync(process.execPath, ['--import', 'tsx', 'scripts/check-release.ts'], {
          cwd: new URL('../../backend/', import.meta.url),
          stdio: 'ignore',
        }).status === 0
      );
    default:
      return false;
  }
}

if (await check(process.argv[2]).catch(() => false)) {
  console.log('Configuração de publicação validada.');
} else {
  console.error(
    'Configuração inválida. Confira o ambiente e o alvo (web, mobile, ios, store ou api).',
  );
  process.exitCode = 1;
}
