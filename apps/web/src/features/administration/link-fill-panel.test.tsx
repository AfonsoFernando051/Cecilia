import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { LinkFillPanel } from './link-fill-panel';

const asAdmin = { userId: MOCK_IDS.users.carla };
const FAST = 20;

const section = () => screen.findByRole('region', { name: 'Preencher links' });
/** A linha de um serviço: o item da lista que traz o nome dele. */
const row = async (panel: HTMLElement, service: string) => {
  await within(panel).findByText(service);
  const found = within(panel)
    .getAllByRole('listitem')
    .find((item) => within(item).queryByText(service));
  if (!found) throw new Error(`Serviço fora da lista: ${service}`);
  return found;
};
const button = (scope: HTMLElement) =>
  within(scope).getByRole('button', { name: 'Preencher links' });

const withStatus =
  (
    change: (
      status: Awaited<ReturnType<MockApiClient['client']['admin']['linkFillStatus']>>,
    ) => unknown,
  ) =>
  async (mock: MockApiClient) => {
    const original = mock.client.admin.linkFillStatus;
    mock.client.admin.linkFillStatus = async () => change(await original()) as never;
  };

describe('LinkFillPanel', () => {
  it('shows what is missing for each service and lets the administrator ask', async () => {
    await renderApp(<LinkFillPanel pollMs={FAST} />, asAdmin);

    const panel = await section();
    const youtube = await row(panel, 'YouTube');
    const spotify = await row(panel, 'Spotify');
    for (const row of [youtube, spotify]) {
      expect(within(row).getByText(/Sem link: \d+/)).toBeTruthy();
      expect(within(row).getByText(/Ainda não buscadas: \d+/)).toBeTruthy();
    }
    expect(within(panel).getByText(/Nenhum pedido foi feito ainda/)).toBeTruthy();
    expect((button(panel) as HTMLButtonElement).disabled).toBe(false);
  });

  it('asks, shows the request running and then completed, and lets it be asked again', async () => {
    const user = userEvent.setup();
    await renderApp(<LinkFillPanel pollMs={FAST} />, asAdmin);
    const panel = await section();
    await row(panel, 'YouTube');

    await user.click(button(panel));

    expect(
      await within(panel).findByText('Pedido registrado. O preenchimento segue em segundo plano.'),
    ).toBeTruthy();
    await waitFor(() => expect(within(panel).getByText(/O último pedido terminou/)).toBeTruthy());
    expect((button(panel) as HTMLButtonElement).disabled).toBe(false);
  });

  it('blocks a second ask while the first one runs', async () => {
    const user = userEvent.setup();
    await renderApp(<LinkFillPanel pollMs={60_000} />, asAdmin);
    const panel = await section();
    await row(panel, 'YouTube');

    await user.click(button(panel));

    expect(await within(panel).findByText(/Preenchimento em andamento/)).toBeTruthy();
    expect((button(panel) as HTMLButtonElement).disabled).toBe(true);
  });

  it('says when the server has no keys and keeps the button off', async () => {
    await renderApp(<LinkFillPanel pollMs={FAST} />, {
      ...asAdmin,
      setup: withStatus((status) => ({
        ...status,
        available: { youtube: false, spotify: false },
      })),
    });

    const panel = await section();
    expect(
      await within(panel).findByText(/não tem as chaves do YouTube nem do Spotify/),
    ).toBeTruthy();
    expect(within(panel).getAllByText('Sem chave no servidor')).toHaveLength(2);
    expect((button(panel) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows until when a service waits, what was written and the failures', async () => {
    await renderApp(<LinkFillPanel pollMs={60_000} />, {
      ...asAdmin,
      setup: withStatus((status) => ({
        ...status,
        request: {
          id: 'r1',
          requestedAt: '2026-11-30T12:00:00.000Z',
          state: 'open',
          filled: { youtube: 4, spotify: 2 },
          failed: 3,
          pausedUntil: { youtube: null, spotify: '2026-12-11T13:05:00.000Z' },
          completedAt: null,
        },
      })),
    });

    const panel = await section();
    const spotify = await row(panel, 'Spotify');
    expect(within(spotify).getByText(/Em espera até \d\d\/\d\d às \d\d:\d\d/)).toBeTruthy();
    expect(within(spotify).getByText(/Gravados neste pedido: 2/)).toBeTruthy();
    expect(within(panel).getByText(/Buscas com falha: 3/)).toBeTruthy();
  });

  it('does not show a wait that belongs to a request that already finished', async () => {
    await renderApp(<LinkFillPanel pollMs={60_000} />, {
      ...asAdmin,
      setup: withStatus((status) => ({
        ...status,
        request: {
          id: 'r1',
          requestedAt: '2026-11-30T12:00:00.000Z',
          state: 'completed',
          filled: { youtube: 1, spotify: 0 },
          failed: 0,
          pausedUntil: { youtube: null, spotify: '2026-12-11T13:05:00.000Z' },
          completedAt: '2026-12-01T12:00:00.000Z',
        },
      })),
    });

    const panel = await section();
    await row(panel, 'Spotify');
    expect(within(panel).queryByText(/Em espera até/)).toBeNull();
    expect(within(panel).getByText(/O último pedido terminou/)).toBeTruthy();
  });

  it('explains the refusal when the server rejects the ask', async () => {
    const user = userEvent.setup();
    await renderApp(<LinkFillPanel pollMs={FAST} />, {
      ...asAdmin,
      setup: async (mock) => {
        mock.client.admin.requestLinkFill = async () => {
          const { ApiError } = await import('@missa/api-client');
          throw new ApiError('conflict', 'link-fill-unavailable');
        };
      },
    });
    const panel = await section();
    await row(panel, 'YouTube');

    await user.click(button(panel));

    expect((await within(panel).findByRole('alert')).textContent).toContain('chaves');
  });
});
