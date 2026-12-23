import { text } from 'node:stream/consumers';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import { plan } from '../../docs/production/automation/plan.mjs';

const requiredJobs = [
  'verify',
  'images',
  'integration-backend',
  'other-browsers (firefox)',
  'other-browsers (webkit)',
];

function checkRun(run, revision) {
  if (
    run.name !== 'CI' ||
    run.event !== 'push' ||
    run.headBranch !== 'main' ||
    run.headSha !== revision ||
    run.status !== 'completed' ||
    run.conclusion !== 'success' ||
    !Array.isArray(run.jobs) ||
    !run.jobs.every((job) => job.conclusion === 'success') ||
    !requiredJobs.every((name) => run.jobs.some((job) => job.name === name))
  ) {
    throw new Error('CI da revisão final não confirmada.');
  }
}

function validApp(name) {
  return (
    typeof name === 'string' &&
    /^[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(name) &&
    !name.includes('homolog')
  );
}

function checkTargets({ environment, webApp, apiApp, origin, googleClientId }) {
  const url = new URL(origin);
  if (
    environment !== 'production' ||
    !validApp(webApp) ||
    !validApp(apiApp) ||
    webApp === apiApp ||
    url.protocol !== 'https:' ||
    url.origin !== origin ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(url.hostname) ||
    /homolog|\.(?:localhost|internal|local)$/.test(url.hostname) ||
    (url.hostname.endsWith('.fly.dev') && url.hostname !== webApp + '.fly.dev') ||
    (googleClientId !== undefined &&
      (typeof googleClientId !== 'string' ||
        !/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(googleClientId)))
  ) {
    throw new Error('Destinos de produção inválidos.');
  }
}

function apiConfig({ apiApp, origin, mode }) {
  return `app = "${apiApp}"
primary_region = "gru"
${mode === 'promote' ? '[deploy]\nrelease_command = "sh release.sh"' : ''}
[env]
  HOST = "::"
  PORT = "3001"
  METRICS_PORT = "9091"
  CLIENT_IP_HEADER = "fly-client-ip"
  AUTH_ISSUER = "${origin}"
  AUTH_AUDIENCE = "missa-apps"
  WEB_ORIGINS = "${origin}"
  PASSWORD_RESET_URL = "${origin}/reset-password"

[checks.ready]
  type = "http"
  port = 3001
  method = "get"
  path = "/api/v1/health/ready"
  interval = "30s"
  timeout = "5s"
  grace_period = "20s"

[metrics]
  port = 9091
  path = "/metrics"
`;
}
function webConfig({ webApp, apiApp, googleClientId }) {
  return `app = "${webApp}"
primary_region = "gru"

[build.args]
  API_PROXY_TARGET = "http://${apiApp}.internal:3001"
  NEXT_PUBLIC_TUNER = "on"
  ${googleClientId ? 'NEXT_PUBLIC_GOOGLE_CLIENT_ID = "' + googleClientId + '"' : ''}

[http_service]
  internal_port = 3000
  force_https = true

[[http_service.checks]]
  method = "GET"
  path = "/delete-account"
  interval = "30s"
  timeout = "5s"
  grace_period = "15s"
`;
}

export function prepare(input, run) {
  const steps = plan(input);
  checkRun(run, input.revision);
  checkTargets(input);
  return {
    dryRun: true,
    environment: input.environment,
    revision: input.revision,
    mode: input.mode,
    steps,
    api: apiConfig(input),
    web: webConfig(input),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { input, run } = JSON.parse(await text(process.stdin));
    process.stdout.write(JSON.stringify(prepare(input, run), null, 2) + '\n');
  } catch {
    process.stderr.write('Preparação bloqueada. Confira evidências, CI e destinos.\n');
    process.exitCode = 1;
  }
}
