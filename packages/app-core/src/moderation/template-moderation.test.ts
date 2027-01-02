import type { TemplateSubmission } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { interfaceMessages as t } from '@missa/i18n';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import {
  templateChangeLines,
  useTemplateModeration,
  useTemplateModerationActions,
} from './template-moderation';

const { ana, carla } = MOCK_IDS.users;
const content = { name: 'Casamento', description: '', moments: ['Entrada', 'Alianças'] };

async function submitted(mock: MockApiClient) {
  await mock.controls.signInAs(ana);
  const { id } = await mock.client.momentTemplates.create({ type: 'wedding', ...content });
  await mock.client.momentTemplates.submit(id);
  await mock.controls.signInAs(carla);
}

describe('the moderation of templates (BR78)', () => {
  const open = async () => {
    const view = await renderCoreHook(
      () => ({ desk: useTemplateModeration(), actions: useTemplateModerationActions() }),
      { userId: carla, setup: submitted },
    );
    await waitFor(() => expect(view.result.current.desk.data?.submissions).toHaveLength(1));
    const id = view.result.current.desk.data?.submissions[0]?.template.id ?? '';
    return { ...view, id };
  };

  it('approves, shows it among the public ones and takes it down with a reason', async () => {
    const { result, id } = await open();

    await act(() => result.current.actions.approve(id));
    await waitFor(() => expect(result.current.desk.data?.published).toHaveLength(1));
    expect(await act(() => result.current.actions.takeDown(id, ' '))).toBe(false);
    expect(result.current.actions.errors.reason).toBe('Informe o motivo.');
    await act(() => result.current.actions.takeDown(id, 'Nome de pessoas'));

    await waitFor(() => expect(result.current.desk.data?.published).toEqual([]));
  });

  it('asks for a reason before refusing, and keeps the refusal of the server', async () => {
    const { result, id } = await open();

    expect(await act(() => result.current.actions.reject(id, ''))).toBe(false);
    expect(result.current.actions.errors.reason).toBe('Informe o motivo.');
    expect(await act(() => result.current.actions.reject(id, 'Repetido'))).toBe(true);
    await waitFor(() => expect(result.current.desk.data?.submissions).toEqual([]));

    expect(await act(() => result.current.actions.approve(id))).toBe(false);
    expect(result.current.actions.failure).toMatchObject({ message: 'template-not-in-review' });
  });
});

describe('templateChangeLines (BR78)', () => {
  const update = (
    published: TemplateSubmission['published'],
    type: 'wedding' | 'mass' = 'wedding',
  ) => templateChangeLines({ template: { id: 't', type, ...content }, published }, t);

  it('has nothing to compare in a new template', () => {
    expect(update(null)).toEqual([]);
  });

  it('says what the update changes for everyone', () => {
    expect(
      update({ name: 'Antigo', description: 'De antes', moments: ['Entrada', 'Saída'] }),
    ).toEqual([
      'Nome, antes: Antigo',
      'Descrição, antes: De antes',
      'Entram: Alianças',
      'Saem: Saída',
    ]);
    expect(
      templateChangeLines(
        {
          template: { id: 't', type: 'wedding', ...content, description: 'Agora com texto' },
          published: { ...content, moments: ['Alianças', 'Entrada'] },
        },
        t,
      ),
    ).toEqual(['Descrição nova', 'A ordem dos momentos muda.']);
  });

  it('names the moments of the rite', () => {
    expect(
      templateChangeLines(
        {
          template: { id: 't', type: 'mass', ...content, moments: ['entrance', 'final'] },
          published: { ...content, moments: ['entrance'] },
        },
        t,
      ),
    ).toEqual(['Entram: Final']);
  });
});
