import { crc32, deflateRawSync } from 'node:zlib';

export interface ArchivedFile {
  readonly path: string;
  readonly data: string | Buffer;
}

const VERSION = 20;
const UTF8_NAMES = 0x0800;
const DEFLATE = 8;
const JANUARY_1ST_1980 = (1 << 5) | 1;

interface Entry {
  readonly name: Buffer;
  readonly crc: number;
  readonly size: number;
  readonly compressed: Buffer;
  readonly offset: number;
}

/**
 * Arquivo ZIP, o recipiente do PowerPoint (ADR-045), sem biblioteca: o `node:zlib` já comprime
 * e calcula o CRC. Sem ZIP64, que só faria falta acima de 4 GB. A data de todo arquivo é a
 * menor que o formato aceita, 01/01/1980, para o mesmo conteúdo dar sempre os mesmos bytes.
 */
export function zipArchive(files: readonly ArchivedFile[]): Buffer {
  const parts: Buffer[] = [];
  const entries: Entry[] = [];
  let offset = 0;
  for (const file of files) {
    const data = typeof file.data === 'string' ? Buffer.from(file.data, 'utf8') : file.data;
    const entry: Entry = {
      name: Buffer.from(file.path, 'utf8'),
      crc: crc32(data),
      size: data.length,
      compressed: deflateRawSync(data),
      offset,
    };
    const local = Buffer.concat([localHeader(entry), entry.name, entry.compressed]);
    parts.push(local);
    entries.push(entry);
    offset += local.length;
  }
  const directory = Buffer.concat(entries.flatMap((entry) => [directoryHeader(entry), entry.name]));
  return Buffer.concat([
    ...parts,
    directory,
    directoryEnd(entries.length, directory.length, offset),
  ]);
}

function localHeader({ name, crc, size, compressed }: Entry): Buffer {
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(VERSION, 4);
  header.writeUInt16LE(UTF8_NAMES, 6);
  header.writeUInt16LE(DEFLATE, 8);
  header.writeUInt16LE(0, 10);
  header.writeUInt16LE(JANUARY_1ST_1980, 12);
  header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(size, 22);
  header.writeUInt16LE(name.length, 26);
  header.writeUInt16LE(0, 28);
  return header;
}

function directoryHeader({ name, crc, size, compressed, offset }: Entry): Buffer {
  const header = Buffer.alloc(46);
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(VERSION, 4);
  header.writeUInt16LE(VERSION, 6);
  header.writeUInt16LE(UTF8_NAMES, 8);
  header.writeUInt16LE(DEFLATE, 10);
  header.writeUInt16LE(0, 12);
  header.writeUInt16LE(JANUARY_1ST_1980, 14);
  header.writeUInt32LE(crc, 16);
  header.writeUInt32LE(compressed.length, 20);
  header.writeUInt32LE(size, 24);
  header.writeUInt16LE(name.length, 28);
  header.writeUInt32LE(offset, 42);
  return header;
}

function directoryEnd(count: number, size: number, offset: number): Buffer {
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return end;
}
