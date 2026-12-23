const MAX_16_BIT = 32767;
const HEADER_BYTES = 44;

function writeAscii(data: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i += 1) data.setUint8(offset + i, text.charCodeAt(i));
}

/** Arquivo WAV (PCM mono, 16 bits) com as amostras, de −1 a 1, repetidas `times` vezes. */
export function wavOf(samples: Float32Array, sampleRate: number, times = 1): Uint8Array {
  const passBytes = samples.length * 2;
  const dataBytes = passBytes * times;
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

  samples.forEach((sample, index) => {
    data.setInt16(HEADER_BYTES + index * 2, Math.round(sample * MAX_16_BIT), true);
  });
  // As repetições copiam os bytes prontos, o que é leve no aparelho.
  const first = bytes.subarray(HEADER_BYTES, HEADER_BYTES + passBytes);
  for (let pass = 1; pass < times; pass += 1) bytes.set(first, HEADER_BYTES + pass * passBytes);
  return bytes;
}
