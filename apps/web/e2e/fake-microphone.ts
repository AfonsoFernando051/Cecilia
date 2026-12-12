/**
 * Microfone falso para o afinador nos testes de ponta a ponta: um WAV gerado aqui, que o
 * Chromium lê como se fosse o microfone e repete sem parar.
 */
import { Buffer } from 'node:buffer';

const SAMPLE_RATE = 48_000;
/** Duração com um número inteiro de ciclos nas três notas: a repetição não tem emenda. */
const SECONDS = 5;

/** WAV mono de 16 bits com uma senoide a meia escala. */
export function sineWav(frequency: number): Buffer {
  const samples = SAMPLE_RATE * SECONDS;
  const data = Buffer.alloc(samples * 2);
  for (let index = 0; index < samples; index += 1) {
    const value = 0.5 * Math.sin((2 * Math.PI * frequency * index) / SAMPLE_RATE);
    data.writeInt16LE(Math.round(value * 32_767), index * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** Argumentos do Chromium para o microfone tocar o WAV, com a permissão dada ou negada. */
export function chromiumMicrophoneArgs(wav: string, { allowed = true } = {}): string[] {
  return [
    '--use-fake-device-for-media-stream',
    `--use-file-for-fake-audio-capture=${wav}`,
    // Sem a interface falsa, o Chromium headless recusa o microfone com NotSupportedError.
    `--use-fake-ui-for-media-stream${allowed ? '' : '=deny'}`,
  ];
}
