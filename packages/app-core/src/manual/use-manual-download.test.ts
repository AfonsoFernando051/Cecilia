import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useManualDownload } from './use-manual-download';

async function setup({ offline = false } = {}) {
  const bytes = new ArrayBuffer(8);
  const pdf = vi.fn(async () => bytes);
  const saveFile = vi.fn(async () => {});
  const { result } = await renderCoreHook(() => useManualDownload(), {
    offline,
    services: { saveFile },
    setup: (mock) => {
      Object.assign(mock.client, { manual: { pdf } });
    },
  });
  return { result, pdf, saveFile, bytes };
}

describe('useManualDownload', () => {
  it('hands the PDF to the platform with a name people recognize', async () => {
    const { result, saveFile, bytes } = await setup();

    await act(async () => result.current?.run());

    expect(saveFile).toHaveBeenCalledWith(bytes, 'manual-cecilia.pdf', 'application/pdf');
    expect(result.current).toMatchObject({ pending: false, failed: false });
  });

  it('asks for one file at a time', async () => {
    const { result, pdf } = await setup();

    await act(async () => {
      await Promise.all([result.current?.run(), result.current?.run()]);
    });

    expect(pdf).toHaveBeenCalledOnce();
  });

  it('tells when it fails and lets the person try again', async () => {
    const { result, pdf, saveFile } = await setup();
    pdf.mockRejectedValueOnce(new Error('network'));

    await act(async () => result.current?.run());
    expect(result.current).toMatchObject({ pending: false, failed: true });

    await act(async () => result.current?.run());
    expect(result.current?.failed).toBe(false);
    expect(saveFile).toHaveBeenCalledOnce();
  });

  it('does not ask the server while offline', async () => {
    const { result, pdf } = await setup({ offline: true });

    await act(async () => result.current?.run());

    expect(result.current?.offline).toBe(true);
    expect(pdf).not.toHaveBeenCalled();
  });

  it('is absent where there is no server to make the file, as in the demonstration', async () => {
    const { result } = await renderCoreHook(() => useManualDownload(), {
      services: { saveFile: vi.fn(async () => {}) },
    });

    expect(result.current).toBeNull();
  });
});
