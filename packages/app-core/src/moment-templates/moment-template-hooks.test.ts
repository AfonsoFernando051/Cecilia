import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { renderWrapper } from '../test/wrapper';
import { useMomentTemplateActions } from './use-moment-template-actions';
import { useMomentTemplateForm } from './use-moment-template-form';
import { useMomentTemplates } from './use-moment-templates';

const input = {
  type: 'retreat',
  name: 'Retiro curto',
  description: '',
  moments: ['Acolhida', 'Envio'],
} as const;

describe('useMomentTemplateActions (BR73)', () => {
  const open = () =>
    renderCoreHook(() => ({ list: useMomentTemplates(), actions: useMomentTemplateActions() }));

  it('shows the created template at once, copies it and removes it', async () => {
    const { result } = await open();
    await waitFor(() => expect(result.current.list.data).toEqual([]));

    await act(() => result.current.actions.create(input));
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
    const [first] = result.current.list.data ?? [];
    if (!first) throw new Error('template not listed');
    await act(() => result.current.actions.copy(first));

    await waitFor(() =>
      expect(result.current.list.data?.map(({ name }) => name)).toEqual([
        'Cópia de Retiro curto',
        'Retiro curto',
      ]),
    );
    expect(result.current.list.data?.[0]?.moments).toEqual(input.moments);
    await act(() => result.current.actions.remove(first.id));
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
  });

  it('keeps the copy of a long name within the limit', async () => {
    const { result } = await open();
    await act(() => result.current.actions.create({ ...input, name: 'a'.repeat(60) }));
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));
    const [first] = result.current.list.data ?? [];
    if (!first) throw new Error('template not listed');

    await act(() => result.current.actions.copy(first));

    expect(result.current.actions.failure).toBeNull();
    await waitFor(() => expect(result.current.list.data).toHaveLength(2));
  });

  it('keeps the refusal instead of throwing', async () => {
    const { result } = await open();

    let done = true;
    await act(async () => {
      done = await result.current.actions.create({ ...input, moments: [] });
    });

    expect(done).toBe(false);
    expect(result.current.actions.failure).toMatchObject({ message: 'invalid-template-moments' });
  });
});

describe('useMomentTemplateForm (BR73)', () => {
  it('creates a template with the moments in the order given', async () => {
    const { result, mock } = await renderCoreHook(() => useMomentTemplateForm(null));
    expect(result.current.canSave).toBe(false);

    act(() => {
      result.current.setType('wedding');
      result.current.setName('Casamento de exemplo');
      result.current.dispatch({ type: 'add-moment', momentName: 'Momento um' });
      result.current.dispatch({ type: 'add-moment', momentName: 'Momento dois' });
      result.current.dispatch({ type: 'move-moment', momentName: 'Momento dois', offset: -1 });
    });
    expect(result.current.canSave).toBe(true);
    await act(() => result.current.submit());

    expect(await mock.client.momentTemplates.list()).toMatchObject([
      { type: 'wedding', name: 'Casamento de exemplo', moments: ['Momento dois', 'Momento um'] },
    ]);
  });

  it('chooses the moments of the mass among those of the rite', async () => {
    const { result, mock } = await renderCoreHook(() => useMomentTemplateForm(null));
    act(() => {
      result.current.dispatch({ type: 'add-moment', momentName: 'Partilha' });
      result.current.setType('mass');
      result.current.setName('Missa de exemplo');
    });
    expect(result.current.draft.moments).toEqual([]);

    act(() => result.current.dispatch({ type: 'add-moment', momentName: 'final' }));
    act(() => result.current.dispatch({ type: 'remove-moment', momentName: 'final' }));
    act(() => result.current.dispatch({ type: 'add-moment', momentName: 'final' }));
    act(() => result.current.dispatch({ type: 'add-moment', momentName: 'entrance' }));
    await act(() => result.current.submit());

    expect(await mock.client.momentTemplates.list()).toMatchObject([
      { type: 'mass', moments: ['entrance', 'final'] },
    ]);
  });

  it('keeps the free names between a retreat and a wedding', async () => {
    const { result } = await renderCoreHook(() => useMomentTemplateForm(null));
    act(() => {
      result.current.dispatch({ type: 'add-moment', momentName: 'Partilha' });
      result.current.setType('wedding');
    });

    expect(result.current.draft.moments).toEqual(['Partilha']);
  });

  it('refuses to write over a change made on another device', async () => {
    const rendered = await renderCoreHook(() => ({ list: useMomentTemplates() }));
    const { momentTemplates } = rendered.mock.client;
    const template = await momentTemplates.create(input);
    const { result } = renderHook(() => useMomentTemplateForm(template), {
      wrapper: renderWrapper(rendered.mock),
    });
    await momentTemplates.save(template.id, { ...input, name: 'De outro aparelho', revision: 1 });

    let done = true;
    await act(async () => {
      done = await result.current.submit();
    });

    expect(done).toBe(false);
    expect(result.current.failure).toMatchObject({ message: 'stale-template' });
  });
});
