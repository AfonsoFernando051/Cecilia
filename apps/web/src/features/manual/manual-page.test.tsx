import { ApiError } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { interfaceMessages as t } from '@missa/i18n';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { ManualPage } from './manual-page';

const withPdf = (pdf: () => Promise<ArrayBuffer>) => async (mock: MockApiClient) => {
  Object.assign(mock.client, { manual: { pdf } });
};

describe('ManualPage (BR70)', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:manual' }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens without an account and leads from the contents to each chapter', async () => {
    const { container } = await renderApp(<ManualPage />, { userId: null });

    expect(screen.getByRole('heading', { level: 1, name: t.manual.title })).toBeTruthy();
    const contents = within(screen.getByRole('navigation', { name: 'Neste manual' }));
    const links = contents.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(
      t.manual.chapters.map(({ title }) => title),
    );
    for (const link of links) {
      expect(container.querySelector(link.getAttribute('href') ?? '')).not.toBeNull();
    }
  });

  it('downloads the PDF with a name people recognize', async () => {
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    await renderApp(<ManualPage />, { setup: withPdf(async () => new ArrayBuffer(8)) });

    await userEvent.click(screen.getByRole('button', { name: 'Baixar em PDF' }));

    await vi.waitFor(() => expect(names).toEqual(['manual-cecilia.pdf']));
  });

  it('tells when the PDF does not come, and keeps the button to try again', async () => {
    await renderApp(<ManualPage />, {
      setup: withPdf(async () => {
        throw new ApiError('server');
      }),
    });

    await userEvent.click(screen.getByRole('button', { name: 'Baixar em PDF' }));

    expect((await screen.findByRole('alert')).textContent).toBe(t.manual.downloadFailed);
    expect(screen.getByRole('button', { name: 'Baixar em PDF' })).toBeTruthy();
  });

  it('offers no PDF where there is no server to make it', async () => {
    await renderApp(<ManualPage />);

    expect(screen.queryByRole('button', { name: 'Baixar em PDF' })).toBeNull();
  });
});
