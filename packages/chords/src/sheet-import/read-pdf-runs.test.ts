import { describe, expect, it, vi } from 'vitest';
import { readPdfRuns, type PdfEngine } from './read-pdf-runs';

class PasswordException extends Error {}

const PAGE_HEIGHT = 842;

/** Motor de PDF de mentira: uma página por texto informado, ou a falha ao abrir. */
function engine(pages: readonly string[] | Error) {
  const destroy = vi.fn(async () => undefined);
  const opened: Uint8Array[] = [];
  const fake: PdfEngine = {
    PasswordException,
    VerbosityLevel: { ERRORS: 0 },
    getDocument: ({ data }) => {
      opened.push(data);
      const promise =
        pages instanceof Error
          ? Promise.reject(pages)
          : Promise.resolve({
              numPages: pages.length,
              getPage: async (number: number) => ({
                getTextContent: async () => ({
                  items: [{ str: pages[number - 1], transform: [10, 0, 0, 10, 72, 770], width: 6 }],
                }),
                getViewport: () => ({
                  convertToViewportPoint: (x: number, y: number) => [x, PAGE_HEIGHT - y],
                }),
              }),
            });
      return { promise, destroy };
    },
  };
  return { fake, destroy, opened };
}

const bytes = new Uint8Array([1, 2, 3]);

describe('readPdfRuns', () => {
  it('collects the text of every page, in order, and releases the document', async () => {
    const { fake, destroy, opened } = engine(['G', 'D']);

    const result = await readPdfRuns(fake, bytes);

    expect(result).toEqual({
      runs: [
        { text: 'G', page: 1, x: 72, y: 72, width: 6, fontSize: 10 },
        { text: 'D', page: 2, x: 72, y: 72, width: 6, fontSize: 10 },
      ],
    });
    expect(opened).toEqual([bytes]);
    expect(destroy).toHaveBeenCalled();
  });

  it.each([
    [new PasswordException(), 'protected'],
    [new Error('não é um PDF'), 'unreadable'],
  ])('answers why the file did not open', async (error, failure) => {
    const { fake, destroy } = engine(error);

    expect(await readPdfRuns(fake, bytes)).toEqual({ failure });
    expect(destroy).toHaveBeenCalled();
  });
});
