import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useIsAdmin, useUserAdministration } from './user-administration';

const { users } = MOCK_IDS;
const asAdmin = { userId: users.carla };

async function administration() {
  const rendered = await renderCoreHook(
    () => ({ panel: useUserAdministration(), admin: useIsAdmin() }),
    asAdmin,
  );
  await waitFor(() => expect(rendered.result.current.panel.users.data).toBeDefined());
  await waitFor(() => expect(rendered.result.current.admin).toBe(true));
  return rendered;
}

type Rendered = Awaited<ReturnType<typeof administration>>;

const listed = ({ result }: Rendered) =>
  result.current.panel.users.data?.items.map((user) => user.id);

const find = ({ result }: Rendered, userId: string) => {
  const found = result.current.panel.users.data?.items.find((user) => user.id === userId);
  if (!found) throw new Error(`Conta fora da lista: ${userId}`);
  return found;
};

describe('useIsAdmin', () => {
  it('is false for who does not administer the platform', async () => {
    const { result } = await renderCoreHook(() => useIsAdmin());

    await waitFor(() => expect(result.current).toBe(false));
  });
});

describe('useUserAdministration', () => {
  it('lists every account until something is searched', async () => {
    const rendered = await administration();

    expect(listed(rendered)).toEqual([users.carla, users.ana, users.bruno]);
    expect(rendered.result.current.panel.pageCount).toBe(1);
  });

  it('searches by what was typed', async () => {
    const rendered = await administration();

    act(() => rendered.result.current.panel.search('  bruno '));

    await waitFor(() => expect(listed(rendered)).toEqual([users.bruno]));
  });

  it('changes a role and keeps the account where it was on the list', async () => {
    const rendered = await administration();

    const done = await act(() =>
      rendered.result.current.panel.setRole(find(rendered, users.bruno), 'moderator', true),
    );

    expect(done).toBe(true);
    await waitFor(() => expect(find(rendered, users.bruno).isModerator).toBe(true));
    expect(listed(rendered)).toEqual([users.carla, users.ana, users.bruno]);
    expect(rendered.result.current.panel.notice).toBe('Papéis de Bruno Lima atualizados.');
  });

  it('explains why the last administrator stays', async () => {
    const rendered = await administration();

    const done = await act(() =>
      rendered.result.current.panel.setRole(find(rendered, users.carla), 'admin', false),
    );

    expect(done).toBe(false);
    expect(rendered.result.current.panel.failure).toBe(
      'Torne outra pessoa administradora antes de remover este papel.',
    );
  });

  it('closes the area to who gives up the own administration', async () => {
    const rendered = await administration();
    await act(() =>
      rendered.result.current.panel.setRole(find(rendered, users.ana), 'admin', true),
    );

    await act(() =>
      rendered.result.current.panel.setRole(find(rendered, users.carla), 'admin', false),
    );

    await waitFor(() => expect(rendered.result.current.admin).toBe(false));
    expect(rendered.result.current.panel.failure).toBeNull();
  });

  it('tells when the server could not be reached', async () => {
    const rendered = await administration();
    rendered.mock.controls.set({ offline: true });

    const done = await act(() =>
      rendered.result.current.panel.setRole(find(rendered, users.bruno), 'moderator', true),
    );

    expect(done).toBe(false);
    expect(rendered.result.current.panel.failure).toContain('internet');
  });
});
