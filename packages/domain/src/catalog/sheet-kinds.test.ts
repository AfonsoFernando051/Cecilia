import { describe, expect, it } from 'vitest';
import { sheetsInUse, type SheetKind } from './sheet-kinds';

const sheet = (revision: number, kind: SheetKind) => ({ revision, kind });

describe('sheetsInUse', () => {
  it('gives the newest sheet of each kind, the complete one first', () => {
    expect(
      sheetsInUse([
        sheet(1, 'complete'),
        sheet(2, 'riff'),
        sheet(3, 'simplified'),
        sheet(5, 'simplified'),
        sheet(4, 'complete'),
      ]),
    ).toEqual([sheet(4, 'complete'), sheet(5, 'simplified'), sheet(2, 'riff')]);
  });

  it('gives only the kinds the song has', () => {
    expect(sheetsInUse([sheet(1, 'complete')])).toEqual([sheet(1, 'complete')]);
    expect(sheetsInUse([])).toEqual([]);
  });
});
