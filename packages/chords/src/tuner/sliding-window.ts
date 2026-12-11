function isCount(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

/**
 * Janela deslizante sobre um fluxo contínuo de amostras que chega em blocos de qualquer tamanho
 * (ADR-033). Entrega uma janela de `size` amostras assim que ela se completa e, depois, a cada
 * `hop` amostras novas. A janela entregue é reaproveitada: quem a recebe não deve guardá-la.
 */
export function createSlidingWindow({
  size,
  hop,
}: {
  readonly size: number;
  readonly hop: number;
}): (samples: Float32Array, onWindow: (window: Float32Array) => void) => void {
  if (!isCount(size) || !isCount(hop) || hop > size) {
    throw new RangeError('the window needs a whole size and a hop between 1 and the size');
  }
  const ring = new Float32Array(size);
  const window = new Float32Array(size);
  let writeAt = 0;
  let untilNext = size;

  const emit = (onWindow: (window: Float32Array) => void) => {
    // O anel começa na amostra mais antiga, que é a próxima a ser sobrescrita.
    window.set(ring.subarray(writeAt));
    window.set(ring.subarray(0, writeAt), size - writeAt);
    onWindow(window);
  };

  return (samples, onWindow) => {
    for (const sample of samples) {
      ring[writeAt] = sample;
      writeAt = (writeAt + 1) % size;
      untilNext -= 1;
      if (untilNext === 0) {
        emit(onWindow);
        untilNext = hop;
      }
    }
  };
}
