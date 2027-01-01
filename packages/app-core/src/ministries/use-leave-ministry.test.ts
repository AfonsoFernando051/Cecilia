import { MOCK_IDS } from '@missa/api-client/mock';
import { ptBR } from '@missa/i18n';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useActiveMinistry } from './active-ministry';
import { useLeaveMinistry } from './use-leave-ministry';
import { useMinistryDetail } from './use-ministry-detail';

const { ministries, users } = MOCK_IDS;

async function inParish(userId: string) {
  const onLeft = vi.fn();
  const view = await renderCoreHook(
    () => ({
      mine: useActiveMinistry(),
      detail: useMinistryDetail(ministries.parish),
      leaving: useLeaveMinistry(ministries.parish, onLeft),
    }),
    { userId },
  );
  await waitFor(() => expect(view.result.current.mine.loaded).toBe(true));
  act(() => view.result.current.mine.select(ministries.parish));
  await waitFor(() => expect(view.result.current.detail.query.data).toBeDefined());
  return { ...view, onLeft };
}

describe('useLeaveMinistry (BR87)', () => {
  it('leaves, goes back to the personal space and drops the ministry from the list', async () => {
    const { result, onLeft } = await inParish(users.bruno);

    act(() => result.current.leaving.leave());

    await waitFor(() => expect(onLeft).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.mine.active?.ministry.kind).toBe('personal'));
    await waitFor(() =>
      expect(result.current.mine.ministries.map(({ ministry }) => ministry.id)).not.toContain(
        ministries.parish,
      ),
    );
    expect(result.current.leaving.error).toBeNull();
  });

  it('does not ask again for a ministry the person can no longer open', async () => {
    const { result, mock, onLeft } = await inParish(users.bruno);
    const get = vi.spyOn(mock.client.ministries, 'get');

    act(() => result.current.leaving.leave());

    await waitFor(() => expect(onLeft).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.leaving.pending).toBe(false));
    expect(get).not.toHaveBeenCalled();
  });

  it('tells the last administrator what to do first, and changes nothing', async () => {
    const { result, onLeft } = await inParish(users.ana);

    act(() => result.current.leaving.leave());

    await waitFor(() => expect(result.current.leaving.error).toBe(ptBR.ministries.leaveLastAdmin));
    expect(onLeft).not.toHaveBeenCalled();
    expect(result.current.mine.active?.ministry.id).toBe(ministries.parish);
  });

  it('explains other failures and lets the person try again', async () => {
    const { result, mock, onLeft } = await inParish(users.bruno);
    mock.controls.set({ failNext: 'network' });

    act(() => result.current.leaving.leave());
    await waitFor(() => expect(result.current.leaving.error).toBe(ptBR.errors.offline.message));
    act(() => result.current.leaving.leave());

    await waitFor(() => expect(onLeft).toHaveBeenCalledOnce());
  });

  it('sends one request when the person confirms twice', async () => {
    const { result, mock, onLeft } = await inParish(users.bruno);
    const leave = vi.spyOn(mock.client.ministries, 'leave');

    act(() => {
      result.current.leaving.leave();
      result.current.leaving.leave();
    });

    await waitFor(() => expect(onLeft).toHaveBeenCalledOnce());
    expect(leave).toHaveBeenCalledOnce();
  });
});
