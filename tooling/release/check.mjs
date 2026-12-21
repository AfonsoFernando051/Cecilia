import { spawnSync } from 'node:child_process';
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
  const invitation = publicUrl(env.EXPO_PUBLIC_INVITATION_ORIGIN || api.origin);
  return (
    env.EXPO_PUBLIC_API_MODE === 'real' &&
    env.EXPO_PUBLIC_OFFLINE_DOWNLOADS === 'true' &&
    /^\/api\/v1\/?$/.test(api.pathname) &&
    invitation.pathname === '/' &&
    !invitation.port
  );
}

async function check(component) {
  switch (component) {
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
  console.error('Configuração inválida. Confira o ambiente e o alvo (web, mobile ou api).');
  process.exitCode = 1;
}
