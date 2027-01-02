import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { EventType, MomentTemplateType } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useTemplatePicker } from './use-template-picker';

const { ana, bruno, carla } = MOCK_IDS.users;
const create = (mock: MockApiClient, type: MomentTemplateType, name: string) =>
  mock.client.momentTemplates.create({
    type,
    name,
    description: '',
    moments: type === 'mass' ? ['entrance'] : ['Entrada'],
  });

/** Ana com um template só dela; Bruno com um de cada tipo, aprovados por Carla. */
async function prepare(mock: MockApiClient) {
  await mock.controls.signInAs(bruno);
  for (const type of ['mass', 'retreat', 'wedding'] as const) {
    await mock.client.momentTemplates.submit((await create(mock, type, `De todos: ${type}`)).id);
  }
  await mock.controls.signInAs(carla);
  for (const { template } of (await mock.client.moderation.templates()).submissions) {
    await mock.client.moderation.reviewTemplate(template.id, { kind: 'approve' });
  }
  await mock.controls.signInAs(ana);
  await create(mock, 'wedding', 'Da Ana');
}
const open = (eventType: EventType) =>
  renderCoreHook(() => useTemplatePicker(eventType), { setup: prepare });

describe('useTemplatePicker (BR74, BR78)', () => {
  it('starts with the templates of the account and switches to those of everyone', async () => {
    const { result } = await open('wedding');
    const names = () => result.current.options.map(({ name }) => name);
    await waitFor(() => expect(names()).toEqual(['Da Ana']));
    expect(result.current.typeFilters).toEqual([]);

    act(() => result.current.setSource('public'));

    await waitFor(() => expect(names()).toEqual(['De todos: wedding']));
  });

  it('filters by type the ones of everyone in a rehearsal, which takes all of them', async () => {
    const { result } = await open('rehearsal');
    act(() => result.current.setSource('public'));
    await waitFor(() => expect(result.current.options).toHaveLength(3));
    expect(result.current.typeFilters).toEqual(['mass', 'retreat', 'wedding']);

    act(() => result.current.setType('mass'));

    expect(result.current.options.map(({ name }) => name)).toEqual(['De todos: mass']);
    // O filtro é da lista de todos: os próprios aparecem sempre inteiros.
    act(() => result.current.setSource('own'));
    await waitFor(() => expect(result.current.options).toHaveLength(1));
    expect(result.current.typeFilters).toEqual([]);
  });

  it('explains an empty list, by source and type', async () => {
    const { result } = await renderCoreHook(() => useTemplatePicker('retreat'));
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.emptyMessage).toBe('Você ainda não tem template de retiro.');

    act(() => result.current.setSource('public'));

    await waitFor(() => expect(result.current.query.isSuccess).toBe(true));
    expect(result.current.emptyMessage).toBe(
      'Ainda não há template de retiro disponível para todos.',
    );
  });
});
