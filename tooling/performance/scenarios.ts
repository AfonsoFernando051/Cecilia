import { startHarness, type Harness } from '../../backend/test/harness';
import { localDatabase, runWave, summarize } from './load';

async function prepare(api: Harness) {
  const token = await api.signToken('fixture-owner');
  const request = async (
    path: string,
    body?: Record<string, unknown>,
    headers?: Record<string, string>,
    method?: 'PUT' | 'POST',
  ) => {
    const response = await api.request(path, token, { body, headers, method });
    if (!response.ok)
      throw new Error('Preparação HTTP ' + response.status + ' em ' + path.split('/')[1]);
    return response;
  };
  const owner = (await (await request('/me')).json()) as { id: string };
  await api.database.query('UPDATE users SET is_moderator=true WHERE id=$1', [owner.id]);
  const group = (await (await request('/ministries', { name: 'Grupo sintético' })).json()) as {
    id: string;
  };
  const event = (await (
    await request('/ministries/' + group.id + '/events', {
      type: 'mass',
      title: 'Ensaio sintético',
      startsAt: '2028-06-01T13:00:00Z',
      timezone: 'America/Sao_Paulo',
      location: 'Local fictício',
    })
  ).json()) as { id: string };
  const items = [];
  for (let i = 0; i < 20; i++) {
    const song = (await (
      await request('/songs/submissions', {
        title: 'Exercício ' + i,
        artists: ['Grupo fictício'],
        chordPro: '[G]Um [C]dois [D]três\n'.repeat(40),
        originalKey: 'G',
        moments: ['entrance'],
        themes: ['mass'],
      })
    ).json()) as { id: string };
    const { latest } = (await (await request('/songs/' + song.id)).json()) as {
      latest: { id: string };
    };
    await request('/moderation/submissions/' + latest.id + '/decision', { kind: 'approve' });
    items.push({
      itemKey: 'song' + i,
      songId: song.id,
      songVersionId: latest.id,
      moment: 'entrance',
      momentName: null,
      eventKey: 'G',
    });
  }
  const base = '/events/' + event.id;
  await request(base + '/setlist/draft', { items }, { 'if-match': '"1"' }, 'PUT');
  await request(
    base + '/setlist/publish',
    undefined,
    { 'idempotency-key': 'fixture-publish' },
    'POST',
  ).catch(() => {
    throw new Error('Falha ao publicar');
  });
  const users: string[] = [];
  for (let i = 0; i < 500; i++)
    users.push(await api.signToken('fixture-user-' + i, { expiration: '30m' }));
  await api.database.query(
    "INSERT INTO ministry_members(ministry_id,user_id,role_id) SELECT $1,u.id,r.id FROM users u CROSS JOIN ministry_roles r WHERE r.ministry_id=$1 AND r.name='Músicos' AND u.auth_subject LIKE 'fixture-user-%'",
    [group.id],
  );
  return {
    users,
    paths: { catalog: '/songs', setlist: base + '/setlist', download: base + '/offline-manifest' },
  };
}

async function main() {
  localDatabase(process.env.TEST_DATABASE_URL);
  const api = await startHarness();
  try {
    const { users, paths } = await prepare(api);
    const results = [];
    for (const [scenario, path] of Object.entries(paths)) {
      const read = async (i: number) => {
        const response = await fetch(api.baseUrl + path, {
          headers: { authorization: 'Bearer ' + users[i] },
          signal: AbortSignal.timeout(15000),
          redirect: 'error',
        });
        const body = await response.arrayBuffer();
        return response.status === 200 && body.byteLength > 0;
      };
      if ((await runWave(5, read)).includes(null))
        throw new Error('Aquecimento falhou em ' + scenario);
      for (const concurrency of [10, 50, 100, 250, 500]) {
        const samples = [];
        for (let wave = 0; wave < 3; wave++) samples.push(...(await runWave(concurrency, read)));
        const result = { scenario, concurrency, ...summarize(samples) };
        results.push(result);
        if (result.errors)
          throw new Error(
            'Erros no cenário ' +
              scenario +
              ' com ' +
              concurrency +
              ' participantes: ' +
              result.errors,
          );
      }
    }
    process.stdout.write(JSON.stringify(results, null, 2) + '\n');
  } finally {
    await api.stop();
  }
}
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.stack?.split('\n').slice(1, 3) : 'Falha no ensaio');
  process.exitCode = 1;
});
