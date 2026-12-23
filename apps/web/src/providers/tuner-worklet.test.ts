import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/** O processador é um arquivo estático da web, como o service worker. */
const SOURCE = readFileSync(join(import.meta.dirname, '../../public/tuner-worklet.js'), 'utf8');
const RENDER_QUANTUM = 128;

interface Posted {
  readonly message: Float32Array;
  readonly transfer: readonly ArrayBuffer[];
}

interface Processor {
  process(inputs: Float32Array[][]): boolean;
}

/** Carrega o arquivo num escopo de AudioWorklet simulado e cria o processador registrado. */
function loadProcessor() {
  const registered = new Map<string, new () => Processor>();
  const posted: Posted[] = [];
  class AudioWorkletProcessor {
    readonly port = {
      postMessage: (message: Float32Array, transfer: ArrayBuffer[]) =>
        posted.push({ message: message.slice(), transfer }),
    };
  }
  runInNewContext(SOURCE, {
    AudioWorkletProcessor,
    Float32Array,
    registerProcessor: (name: string, processor: new () => Processor) =>
      registered.set(name, processor),
  });
  const Capture = registered.get('tuner-capture');
  if (!Capture) throw new Error('tuner-capture was not registered');
  return { processor: new Capture(), posted };
}

/** Um quantum de 128 amostras, com valores que dizem a posição de cada uma. */
const quantum = (index: number) =>
  Float32Array.from({ length: RENDER_QUANTUM }, (_value, sample) => index + sample / 1000);

describe('tuner-worklet.js', () => {
  it('joins render quanta into blocks of 1024 samples, in order', () => {
    const { processor, posted } = loadProcessor();

    for (let index = 0; index < 16; index += 1) processor.process([[quantum(index)]]);

    expect(posted).toHaveLength(2);
    const expected = (from: number) =>
      Array.from({ length: 8 }, (_value, offset) => Array.from(quantum(from + offset))).flat();
    expect(Array.from(posted[0]?.message ?? [])).toEqual(expected(0));
    expect(Array.from(posted[1]?.message ?? [])).toEqual(expected(8));
  });

  it('fills whole blocks with quanta of any size, as a render size hint may give', () => {
    const { processor, posted } = loadProcessor();
    const ramp = Float32Array.from({ length: 3 * 1023 }, (_value, index) => index);

    for (let start = 0; start < ramp.length; start += 1023) {
      processor.process([[ramp.subarray(start, start + 1023)]]);
    }

    expect(posted.map(({ message }) => [message[0], message.length, message[1023]])).toEqual([
      [0, 1024, 1023],
      [1024, 1024, 2047],
    ]);
  });

  it('posts nothing before a block is full', () => {
    const { processor, posted } = loadProcessor();

    for (let index = 0; index < 7; index += 1) processor.process([[quantum(index)]]);

    expect(posted).toHaveLength(0);
  });

  it('transfers the buffer of each block instead of copying it', () => {
    const { processor, posted } = loadProcessor();

    for (let index = 0; index < 8; index += 1) processor.process([[quantum(index)]]);

    expect(posted[0]?.transfer).toHaveLength(1);
    expect(posted[0]?.transfer[0]?.byteLength).toBe(1024 * Float32Array.BYTES_PER_ELEMENT);
  });

  it('copies the input, which the audio engine reuses for the next quantum', () => {
    const { processor, posted } = loadProcessor();
    const reused = quantum(0);

    for (let index = 0; index < 8; index += 1) {
      reused.set(quantum(index));
      processor.process([[reused]]);
    }

    expect(posted[0]?.message[0]).toBe(0);
    expect(posted[0]?.message[1023]).toBeCloseTo(7 + 127 / 1000, 5);
  });

  it('keeps running and posts nothing while the microphone sends no channel', () => {
    const { processor, posted } = loadProcessor();

    const alive = [processor.process([[]]), processor.process([])].every(Boolean);

    expect(alive).toBe(true);
    expect(posted).toHaveLength(0);
  });
});
