import type { PdfEngine } from '@missa/chords';
import { readBase64Pdf } from './read-base64-pdf';

function engine(open: () => Promise<{ numPages: number; getPage: never }>) {
  const opened: Uint8Array[] = [];
  const fake: PdfEngine = {
    PasswordException: class extends Error {},
    VerbosityLevel: { ERRORS: 0 },
    getDocument: ({ data }) => {
      opened.push(data);
      return { promise: open(), destroy: async () => undefined };
    },
  };
  return { fake, opened };
}

const empty = async () => ({ numPages: 0, getPage: undefined as never });

describe('readBase64Pdf', () => {
  it('hands the bytes of the file to the PDF engine', async () => {
    const { fake, opened } = engine(empty);

    expect(await readBase64Pdf(fake, 'JVBERv8=')).toEqual({ runs: [] });
    expect(Array.from(opened[0] ?? [])).toEqual([0x25, 0x50, 0x44, 0x46, 0xff]);
  });

  it('answers unreadable instead of failing, since errors do not cross the WebView', async () => {
    const { fake } = engine(empty);
    fake.getDocument = () => {
      throw new Error('motor quebrado');
    };

    expect(await readBase64Pdf(fake, 'JVBERg==')).toEqual({ failure: 'unreadable' });
  });
});
