import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MusicianScreen } from '../features/musician-mode/musician-screen';
import { SetlistSection } from '../features/setlists/setlist-section';
import { fakeFrames, fakePage } from './fake-page-scroll';
import { renderApp } from './render-app';

const { events } = MOCK_IDS;

/** O servidor responde a tudo, menos ao plano da conta. */
const withoutPlan = {
  setup: async ({ client }: MockApiClient) => {
    client.plans.mine = () => Promise.reject(new ApiError('server'));
  },
};

describe('with the plan out of reach (BR48)', () => {
  it('still exports the setlist', async () => {
    const exportFile = vi.fn(async () => new ArrayBuffer(8));
    URL.createObjectURL = vi.fn(() => 'blob:setlist');
    URL.revokeObjectURL = vi.fn();
    const download = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    await renderApp(
      <SetlistSection eventId={events.sundayMass} eventType="mass" date="2026-12-06" />,
      {
        setup: async (mock) => {
          await withoutPlan.setup(mock);
          mock.client.setlists.exportFile = exportFile;
        },
      },
    );
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Exportar repertório' }));
    await user.click(screen.getByRole('button', { name: 'Exportar revisão publicada' }));
    const slides = within(screen.getByRole('dialog')).getByRole('group', { name: 'PowerPoint' });
    await user.click(within(slides).getByRole('button', { name: 'Somente letra' }));

    expect(exportFile).toHaveBeenCalledWith(events.sundayMass, 'pptx', 'published', 'lyrics');
    download.mockRestore();
  });

  it('still opens the musician mode and scrolls by itself', async () => {
    const page = fakePage();
    try {
      const screenFrames = fakeFrames();
      await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
        ...withoutPlan,
        frames: screenFrames.frames,
      });
      await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

      await userEvent.setup().click(screen.getByRole('button', { name: 'Rolar automaticamente' }));
      screenFrames.advance(30);

      expect(page.scrolled()).toBeGreaterThan(0);
    } finally {
      page.restore();
      vi.restoreAllMocks();
    }
  });
});
