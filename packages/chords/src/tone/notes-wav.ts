/** Volume das notas de referência: baixo, para não assustar nem saturar o alto-falante. */
const AMPLITUDE = 0.3;
/** Entrada e saída suaves de cada nota, em segundos, para não estalar. */
const FADE_SECONDS = 0.03;
const MAX_16_BIT = 32767;
const HEADER_BYTES = 44;

const frequencyOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function envelope(sample: number, total: number, fade: number): number {
  return Math.min(1, sample / fade, (total - 1 - sample) / fade);
}

function writeAscii(data: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i += 1) data.setUint8(offset + i, text.charCodeAt(i));
}

/**
 * Arquivo WAV (PCM mono, 16 bits) com as notas MIDI em seguida, cada uma com `secondsPerNote`,
 * em onda senoidal. Serve às notas de referência do Treino vocal onde não há síntese de som.
 */
export function notesWav(
  notes: readonly number[],
  secondsPerNote: number,
  sampleRate: number,
): Uint8Array {
  const perNote = Math.round(secondsPerNote * sampleRate);
  const fade = Math.max(1, Math.round(FADE_SECONDS * sampleRate));
  const dataBytes = notes.length * perNote * 2;
  const bytes = new Uint8Array(HEADER_BYTES + dataBytes);
  const data = new DataView(bytes.buffer);

  writeAscii(data, 0, 'RIFF');
  data.setUint32(4, 36 + dataBytes, true);
  writeAscii(data, 8, 'WAVE');
  writeAscii(data, 12, 'fmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true); // PCM
  data.setUint16(22, 1, true); // mono
  data.setUint32(24, sampleRate, true);
  data.setUint32(28, sampleRate * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  writeAscii(data, 36, 'data');
  data.setUint32(40, dataBytes, true);

  notes.forEach((midi, index) => {
    const step = (2 * Math.PI * frequencyOf(midi)) / sampleRate;
    for (let sample = 0; sample < perNote; sample += 1) {
      const value =
        Math.sin(step * sample) * AMPLITUDE * envelope(sample, perNote, fade) * MAX_16_BIT;
      data.setInt16(HEADER_BYTES + (index * perNote + sample) * 2, Math.round(value), true);
    }
  });
  return bytes;
}
