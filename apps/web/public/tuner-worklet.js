/* global registerProcessor, AudioWorkletProcessor */

/*
 * Captura do afinador (ADR-033, BR26). Junta os quanta de 128 amostras do microfone em blocos
 * de 1.024 e os passa à página, transferindo o buffer. Nada é guardado além do bloco em curso.
 */
const BLOCK_SIZE = 1024;

class TunerCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(BLOCK_SIZE);
    this.filled = 0;
  }

  process(inputs) {
    // Um canal só: o nó mistura a entrada em mono. Sem canal, o microfone não mandou som.
    const samples = inputs[0]?.[0];
    if (samples) this.collect(samples);
    return true;
  }

  collect(samples) {
    let read = 0;
    while (read < samples.length) {
      const count = Math.min(samples.length - read, BLOCK_SIZE - this.filled);
      // Cópia: o motor de áudio reaproveita o mesmo array no quantum seguinte.
      this.block.set(samples.subarray(read, read + count), this.filled);
      this.filled += count;
      read += count;
      if (this.filled === BLOCK_SIZE) this.send();
    }
  }

  send() {
    this.port.postMessage(this.block, [this.block.buffer]);
    this.block = new Float32Array(BLOCK_SIZE);
    this.filled = 0;
  }
}

registerProcessor('tuner-capture', TunerCapture);
