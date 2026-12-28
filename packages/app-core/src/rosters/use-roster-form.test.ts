import { act, renderHook } from '@testing-library/react';
import { interfaceMessages } from '@missa/i18n';
import { describe, expect, it, vi } from 'vitest';
import { renderWrapper } from '../test/wrapper';
import { createMockApiClient } from '@missa/api-client/mock';
import { useRosterForm } from './use-roster-form';

const { refusals } = interfaceMessages.roster;

function form(options: Partial<Parameters<typeof useRosterForm>[0]> = {}) {
  const onSave = vi.fn(async () => true);
  const rendered = renderHook(
    () => useRosterForm({ entry: null, usedFunctions: ['Sanfona'], onSave, ...options }),
    { wrapper: renderWrapper(createMockApiClient({ latencyMs: 0 })) },
  );
  return { onSave, ...rendered };
}

describe('useRosterForm', () => {
  it('offers the functions of the list and the ones created before', () => {
    const { result } = form();

    const names = result.current.options.map(({ name }) => name);
    expect(names.slice(0, 2)).toEqual(['Voz', 'Vocal de apoio']);
    expect(names.at(-1)).toBe('Sanfona');
    expect(result.current.options.some(({ checked }) => checked)).toBe(false);
  });

  it('saves the person with the chosen functions and the new ones, written with commas', async () => {
    const { result, onSave } = form();
    act(() => {
      result.current.choosePerson('bruno');
      result.current.toggle('guitar');
      result.current.toggle('voice');
      result.current.toggle('voice');
      result.current.toggle('Sanfona');
      result.current.writeOthers('Violoncelo, , sanfona');
    });

    await act(() => result.current.save());

    expect(onSave).toHaveBeenCalledExactlyOnceWith('bruno', {
      functions: ['guitar'],
      customFunctions: ['Sanfona', 'Violoncelo'],
    });
  });

  it('takes a written name that is on the list as the function of the list', async () => {
    const { result, onSave } = form();
    act(() => {
      result.current.choosePerson('bruno');
      result.current.toggle('guitar');
      result.current.writeOthers('violão, VOCAL  de apoio, Violoncelo');
    });

    await act(() => result.current.save());

    expect(onSave).toHaveBeenCalledExactlyOnceWith('bruno', {
      functions: ['backing-vocals', 'guitar'],
      customFunctions: ['Violoncelo'],
    });
  });

  it('shows once a function of the list that was saved as a written name', () => {
    const entry = {
      userId: 'bruno',
      displayName: 'Bruno',
      functions: ['bass'],
      customFunctions: ['violao'],
      answer: 'going',
      reason: null,
    } as const;
    const { result } = form({ entry, usedFunctions: ['violao', 'Sanfona'] });

    const { options } = result.current;
    expect(options.filter(({ checked }) => checked).map(({ name }) => name)).toEqual([
      'Violão',
      'Baixo',
    ]);
    expect(options.some(({ name }) => name === 'violao')).toBe(false);
  });

  it('starts from what the person already does', async () => {
    const entry = {
      userId: 'bruno',
      displayName: 'Bruno',
      functions: ['bass'],
      customFunctions: ['Viola caipira'],
      answer: 'going',
      reason: null,
    } as const;
    const { result, onSave } = form({ entry });

    expect(result.current.options.filter(({ checked }) => checked).map(({ name }) => name)).toEqual(
      ['Baixo', 'Viola caipira'],
    );
    await act(() => result.current.save());

    expect(onSave).toHaveBeenCalledWith('bruno', {
      functions: ['bass'],
      customFunctions: ['Viola caipira'],
    });
  });

  it.each([
    ['no function', '', refusals['roster-function-required']],
    ['too many functions', 'a,b,c,d,e,f,g,h,i', refusals['too-many-roster-functions']],
    ['a name too long', 'x'.repeat(41), refusals['roster-function-too-long']],
  ])('does not send %s', async (_case, others, message) => {
    const { result, onSave } = form();
    act(() => {
      result.current.choosePerson('bruno');
      result.current.writeOthers(others);
    });

    await act(() => result.current.save());

    expect(onSave).not.toHaveBeenCalled();
    expect(result.current.invalidFunctions).toBe(message);
  });

  it('asks for the person', async () => {
    const { result, onSave } = form();
    act(() => result.current.toggle('voice'));

    await act(() => result.current.save());

    expect(onSave).not.toHaveBeenCalled();
    expect(result.current.missingPerson).toBe(true);
  });
});
