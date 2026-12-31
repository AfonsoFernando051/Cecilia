/**
 * Envio do app Android à Google Play pela API oficial, sem o EAS (ADR-044) e sem dependência nova.
 * O lançamento entra sempre como rascunho numa faixa de teste: quem publica é uma pessoa, no console.
 */
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import { pathToFileURL } from 'node:url';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://androidpublisher.googleapis.com';
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const TOKEN_SECONDS = 3600;
const NOTES_LIMIT = 500;

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function signedAssertion({ client_email, private_key }, now) {
  const iat = Math.floor(now() / 1000);
  const claims = { iss: client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + TOKEN_SECONDS };
  const content = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(claims)}`;
  return `${content}.${createSign('RSA-SHA256').update(content).sign(private_key, 'base64url')}`;
}

async function read(response) {
  const text = await response.text();
  if (response.ok) return text ? JSON.parse(text) : {};
  let reason = '';
  try {
    const body = JSON.parse(text);
    reason = body.error?.message ?? body.error_description ?? '';
  } catch {
    // Uma página de erro em HTML não ajuda: o código HTTP basta.
  }
  throw new Error(`A Google Play respondeu ${response.status}. ${reason}`.trim());
}

export async function openPlayStore({ account, packageName, request = fetch, now = Date.now }) {
  const { access_token } = await read(
    await request(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: signedAssertion(account, now),
      }),
    }),
  );
  const edits = `/androidpublisher/v3/applications/${packageName}/edits`;
  const call = async (path, { method = 'GET', body, type = 'application/json' } = {}) =>
    read(
      await request(`${API}${path}`, {
        method,
        body,
        headers: { authorization: `Bearer ${access_token}`, ...(body && { 'content-type': type }) },
      }),
    );

  return {
    /** Uma edição só vale depois do `commit`; sem ele, nada muda na loja. */
    async edit() {
      const { id } = await call(edits, { method: 'POST' });
      const path = `${edits}/${id}`;
      return {
        tracks: async () => (await call(`${path}/tracks`)).tracks ?? [],
        bundles: async () => (await call(`${path}/bundles`)).bundles ?? [],
        upload: (bundle) =>
          call(`/upload${path}/bundles?uploadType=media`, {
            method: 'POST',
            body: bundle,
            type: 'application/octet-stream',
          }),
        updateTrack: (track) =>
          call(`${path}/tracks/${encodeURIComponent(track.track)}`, {
            method: 'PUT',
            body: JSON.stringify(track),
          }),
        commit: () => call(`${path}:commit`, { method: 'POST' }),
        discard: () => call(path, { method: 'DELETE' }),
      };
    },
  };
}

function testingTrack(tracks, name) {
  if (/(^|:)production$/.test(name)) throw new Error('Este comando só envia a faixas de teste.');
  const track = tracks.find((candidate) => candidate.track === name);
  if (!track) {
    const known = tracks.map((candidate) => candidate.track).join(', ');
    throw new Error(`A faixa "${name}" não existe. Faixas do app: ${known}.`);
  }
  // Atualizar a faixa substitui a lista toda: um rascunho feito no console seria perdido.
  if (track.releases?.some((release) => release.status === 'draft')) {
    throw new Error(`A faixa "${name}" já tem um rascunho. Publique-o ou descarte-o no console.`);
  }
  return track;
}

/** Maior código já usado. Confere também a faixa, para falhar antes da compilação demorada. */
export async function highestBuild(store, trackName) {
  const edit = await store.edit();
  const [tracks, bundles] = [await edit.tracks(), await edit.bundles()];
  await edit.discard();
  testingTrack(tracks, trackName);
  const released = tracks.flatMap((track) =>
    (track.releases ?? []).flatMap((release) => release.versionCodes ?? []),
  );
  return Math.max(0, ...bundles.map((bundle) => bundle.versionCode), ...released.map(Number));
}

export function releaseNotes(text) {
  const notes = text.trim();
  if (!notes || notes.length > NOTES_LIMIT) {
    throw new Error(`As notas da versão devem ter de 1 a ${NOTES_LIMIT} caracteres.`);
  }
  return notes;
}

export async function sendDraft(store, { bundle, versionCode, versionName, track, notes }) {
  const text = releaseNotes(notes);
  const edit = await store.edit();
  const current = testingTrack(await edit.tracks(), track);
  const uploaded = await edit.upload(bundle);
  if (uploaded.versionCode !== versionCode) {
    throw new Error(
      `O pacote tem o código ${uploaded.versionCode}, e o esperado é ${versionCode}.`,
    );
  }
  await edit.updateTrack({
    track,
    releases: [
      ...(current.releases ?? []),
      {
        name: `${versionCode} (${versionName})`,
        versionCodes: [String(versionCode)],
        status: 'draft',
        releaseNotes: [{ language: 'pt-BR', text }],
      },
    ],
  });
  await edit.commit();
}

/** O erro do JSON.parse mostraria um trecho do arquivo, que é um segredo. */
function readAccount(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error('Não foi possível ler a chave da conta de serviço da Google Play.');
  }
}

async function main([command, ...files]) {
  if (command === 'notes') {
    releaseNotes(readFileSync(files[0], 'utf8'));
    return;
  }
  const { expo } = JSON.parse(
    readFileSync(new URL('../../apps/mobile/app.json', import.meta.url), 'utf8'),
  );
  const store = await openPlayStore({
    account: readAccount(env.CECILIA_PLAY_SERVICE_ACCOUNT),
    packageName: expo.android.package,
  });
  const track = env.CECILIA_PLAY_TRACK || 'alpha';
  switch (command) {
    case 'last-build':
      console.log(await highestBuild(store, track));
      return;
    case 'send':
      await sendDraft(store, {
        bundle: readFileSync(files[0]),
        versionCode: expo.android.versionCode,
        versionName: expo.version,
        track,
        notes: readFileSync(files[1], 'utf8'),
      });
      console.log(`Rascunho criado na faixa "${track}".`);
      return;
    default:
      throw new Error('Use notes, last-build ou send.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
