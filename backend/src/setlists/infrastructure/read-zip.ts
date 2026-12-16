import { crc32, inflateRawSync } from 'node:zlib';

/**
 * Só para testes: lê um ZIP pelo diretório central, como os leitores fazem, e confere o CRC de
 * cada arquivo. Devolve os arquivos na ordem do diretório.
 */
export function readZip(zip: Buffer): [string, string][] {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error('ZIP without a central directory');
  const count = zip.readUInt16LE(end + 10);
  let entry = zip.readUInt32LE(end + 16);
  const files: [string, string][] = [];
  for (let index = 0; index < count; index += 1) {
    if (zip.readUInt32LE(entry) !== 0x02014b50) throw new Error('invalid directory entry');
    const method = zip.readUInt16LE(entry + 10);
    const crc = zip.readUInt32LE(entry + 16);
    const compressedSize = zip.readUInt32LE(entry + 20);
    const nameLength = zip.readUInt16LE(entry + 28);
    const local = zip.readUInt32LE(entry + 42);
    const name = zip.toString('utf8', entry + 46, entry + 46 + nameLength);
    const localNameLength = zip.readUInt16LE(local + 26);
    if (zip.readUInt32LE(local) !== 0x04034b50) throw new Error(`${name} has no local header`);
    if (zip.toString('utf8', local + 30, local + 30 + localNameLength) !== name) {
      throw new Error(`${name} has another name in its local header`);
    }
    const start = local + 30 + localNameLength + zip.readUInt16LE(local + 28);
    const stored = zip.subarray(start, start + compressedSize);
    const data = method === 8 ? inflateRawSync(stored) : stored;
    if (crc32(data) !== crc) throw new Error(`${name} has a wrong CRC`);
    files.push([name, data.toString('utf8')]);
    entry += 46 + nameLength + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32);
  }
  return files;
}
