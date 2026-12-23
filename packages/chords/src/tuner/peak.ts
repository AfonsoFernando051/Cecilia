/*
 * Vértice de um pico amostrado, para a NSDF do detector. Laço numérico quente: o pico recebido
 * tem um vizinho de cada lado, e o ajuste só lê índices conferidos. As leituras usam
 * `as number`, que só desfaz o `| undefined` de `noUncheckedIndexedAccess`.
 */

/**
 * Parte do topo do pico usada no ajuste da parábola. Com três pontos só, o ruído desloca muito
 * o vértice dos picos largos das notas graves; com o topo inteiro, a forma não é mais parábola.
 */
const PEAK_FIT_DROP = 0.01;

/** Altura do pico em `index`, pela parábola dele e dos dois vizinhos (a claridade do MPM). */
export function peakHeight(values: Float64Array, index: number): number {
  const before = values[index - 1] as number;
  const at = values[index] as number;
  const after = values[index + 1] as number;
  const curvature = before - 2 * at + after;
  if (curvature === 0) return at;
  const offset = (before - after) / (2 * curvature);
  return at - ((before - after) * offset) / 4;
}

/**
 * Posição do vértice do pico em `index`, por mínimos quadrados de uma parábola sobre o topo do
 * pico: os pontos a até `PEAK_FIT_DROP` abaixo dele, ao menos um de cada lado. Se o topo não
 * curva para baixo, fica o próprio índice.
 */
export function peakPosition(values: Float64Array, index: number): number {
  const top = (values[index] as number) - PEAK_FIT_DROP;
  let reach = 1;
  while (
    index - reach - 1 >= 0 &&
    index + reach + 1 < values.length &&
    (values[index - reach - 1] as number) >= top &&
    (values[index + reach + 1] as number) >= top
  ) {
    reach += 1;
  }
  let count = 0;
  let sumX2 = 0;
  let sumX4 = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2Y = 0;
  for (let x = -reach; x <= reach; x += 1) {
    const y = values[index + x] as number;
    count += 1;
    sumX2 += x * x;
    sumX4 += x ** 4;
    sumY += y;
    sumXY += x * y;
    sumX2Y += x * x * y;
  }
  const slope = sumXY / sumX2;
  const curvature = (count * sumX2Y - sumX2 * sumY) / (count * sumX4 - sumX2 * sumX2);
  return curvature < 0 ? index - slope / (2 * curvature) : index;
}
