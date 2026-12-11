import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { LinkFillPanel } from './link-fill-panel';

const asAdmin = { userId: MOCK_IDS.users.carla };
const FAST = 20;

const askButton = () => screen.getByRole('button', { name: 'Preencher links' });
const ready = () => screen.findAllByText(/Sem link: \d+/);

type Status = Awaited<ReturnType<MockApiClient['client']['admin']['linkFillStatus']>>;
const withStatus = (change: (status: Status) => unknown) => async (mock: MockApiClient) => {
  const original = mock.client.admin.linkFillStatus;
  mock.client.admin.linkFillStatus = async () => change(await original()) as Status;
};

describe('LinkFillPanel', () => {
  it('shows what is missing for each service and lets the administrator ask', async () => {
    await renderApp(<LinkFillPanel pollMs={FAST} />, asAdmin);

    expect(await ready()).toHaveLength(2);
    expect(screen.getByText('YouTube')).toBeTruthy();
    expect(screen.getByText('Spotify')).toBeTruthy();
    expect(screen.getAllByText(/Ainda não buscadas: \d+/)).toHaveLength(2);
    expect(screen.getByText(/Nenhum pedido foi feito ainda/)).toBeTruthy();
    expect(askButton()).toBeEnabled();
  });

  it('asks, shows the request finish, and lets it be asked again', async () => {
    await renderApp(<LinkFillPanel pollMs={FAST} />, asAdmin);
    await ready();

    await fireEvent.press(askButton());

    expect(
      await screen.findByText('Pedido registrado. O preenchimento segue em segundo plano.'),
    ).toBeTruthy();
    expect(await screen.findByText(/O último pedido terminou/)).toBeTruthy();
    await waitFor(() => expect(askButton()).toBeEnabled());
  });

  it('blocks a second ask while the first one runs', async () => {
    await renderApp(<LinkFillPanel pollMs={60_000} />, asAdmin);
    await ready();

    await fireEvent.press(askButton());

    expect(await screen.findByText(/Preenchimento em andamento/)).toBeTruthy();
    expect(askButton()).toBeDisabled();
  });

  it('says when the server has no keys and keeps the button off', async () => {
    await renderApp(<LinkFillPanel pollMs={FAST} />, {
      ...asAdmin,
      setup: withStatus((status) => ({ ...status, available: { youtube: false, spotify: false } })),
    });

    expect(await screen.findByText(/não tem as chaves do YouTube nem do Spotify/)).toBeTruthy();
    expect(screen.getAllByText('Sem chave no servidor')).toHaveLength(2);
    expect(askButton()).toBeDisabled();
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

    expect(await screen.findByText(/Em espera até \d\d\/\d\d às \d\d:\d\d/)).toBeTruthy();
    expect(screen.getByText(/Gravados neste pedido: 2/)).toBeTruthy();
    expect(screen.getByText(/Buscas com falha: 3/)).toBeTruthy();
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

    await ready();
    expect(screen.queryByText(/Em espera até/)).toBeNull();
    expect(screen.getByText(/O último pedido terminou/)).toBeTruthy();
  });

  it('explains the refusal when the server rejects the ask', async () => {
    await renderApp(<LinkFillPanel pollMs={FAST} />, {
      ...asAdmin,
      setup: async (mock) => {
        mock.client.admin.requestLinkFill = async () => {
          throw new ApiError('conflict', 'link-fill-unavailable');
        };
      },
    });
    await ready();

    await fireEvent.press(askButton());

    expect(await screen.findByText(/chaves/)).toBeTruthy();
  });
});
