type Sample = number | null;

export function localDatabase(url: string | undefined) {
  if (!url || !/^postgresql:\/\/postgres:[a-f0-9]+@127\.0\.0\.1:55489\/cecilia_perf$/.test(url))
    throw new Error('Banco fora do ensaio local');
  return url;
}

export function summarize(samples: readonly Sample[]) {
  const sorted = samples.filter((x): x is number => x !== null).sort((a, b) => a - b);
  const rank = (q: number) => sorted[Math.ceil(q * sorted.length) - 1] ?? null;
  return {
    requests: samples.length,
    errors: samples.length - sorted.length,
    p50: rank(0.5),
    p95: rank(0.95),
    p99: rank(0.99),
  };
}

export async function runWave(
  users: number,
  request: (index: number) => Promise<boolean>,
): Promise<Sample[]> {
  if (!Number.isInteger(users) || users < 1 || users > 500) throw new Error('Carga fora do limite');
  return Promise.all(
    Array.from({ length: users }, async (_, index) => {
      const start = performance.now();
      try {
        return (await request(index)) ? Math.round(performance.now() - start) : null;
      } catch {
        return null;
      }
    }),
  );
}
