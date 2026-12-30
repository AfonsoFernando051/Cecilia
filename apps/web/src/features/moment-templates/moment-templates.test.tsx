import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { MockApiClient } from '@missa/api-client/mock';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { MomentTemplateScreen } from './moment-template-screen';
import { MomentTemplatesScreen } from './moment-templates-screen';

const retreat = {
  type: 'retreat',
  name: 'Retiro curto',
  description: 'De um dia.',
  moments: ['Acolhida', 'Envio'],
} as const;
const withRetreat = async (mock: MockApiClient) => {
  await mock.client.momentTemplates.create(retreat);
};

describe('MomentTemplatesScreen (BR73)', () => {
  it('tells there is no template yet and leads to a new one', async () => {
    await renderApp(<MomentTemplatesScreen />);

    expect(await screen.findByText('Nenhum template ainda')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Novo template' }).getAttribute('href')).toBe(
      '/moment-templates/new',
    );
  });

  it('shows what each template has, copies it and asks before deleting', async () => {
    const user = userEvent.setup();
    await renderApp(<MomentTemplatesScreen />, { setup: withRetreat });
    const list = await screen.findByRole('list', { name: 'Seus templates' });
    expect(within(list).getByText('Retiro · 2 momentos')).toBeTruthy();
    expect(within(list).getByText('Acolhida · Envio')).toBeTruthy();
    expect(
      within(list).getByRole('link', { name: 'Editar Retiro curto' }).getAttribute('href'),
    ).toMatch(/^\/moment-templates\/.+/);

    await user.click(screen.getByRole('button', { name: 'Copiar Retiro curto' }));
    expect(await screen.findByText('Cópia de Retiro curto')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Excluir Retiro curto' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/continuam como estão/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Excluir template' }));
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Editar Retiro curto' })).toBeNull(),
    );
    expect(screen.getByText('Cópia de Retiro curto')).toBeTruthy();
  });
});

describe('MomentTemplateScreen (BR73)', () => {
  it('creates a template with its moments in order', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<MomentTemplateScreen templateId={null} />);
    const save = await screen.findByRole('button', { name: 'Criar template' });
    expect(save).toHaveProperty('disabled', true);

    await user.selectOptions(screen.getByLabelText('Tipo de evento'), 'Casamento');
    await user.type(screen.getByLabelText('Nome do template'), 'Casamento de exemplo');
    for (const name of ['Momento um', 'Momento dois']) {
      await user.type(screen.getByLabelText('Nome do novo momento'), name);
      await user.click(screen.getByRole('button', { name: 'Adicionar momento' }));
    }
    await user.click(screen.getByRole('button', { name: 'Subir o momento Momento dois' }));
    await user.click(save);

    await waitFor(async () =>
      expect(await mock.client.momentTemplates.list()).toMatchObject([
        { type: 'wedding', moments: ['Momento dois', 'Momento um'] },
      ]),
    );
  });

  it('marks the moments of a mass, in the order of the rite', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<MomentTemplateScreen templateId={null} />);
    await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Missa');
    await user.type(screen.getByLabelText('Nome do template'), 'Missa de exemplo');
    expect(screen.queryByLabelText('Nome do novo momento')).toBeNull();

    await user.click(screen.getByRole('checkbox', { name: 'Final' }));
    await user.click(screen.getByRole('checkbox', { name: 'Entrada' }));
    await user.click(screen.getByRole('button', { name: 'Criar template' }));

    await waitFor(async () =>
      expect(await mock.client.momentTemplates.list()).toMatchObject([
        { type: 'mass', moments: ['entrance', 'final'] },
      ]),
    );
  });

  it('edits one that exists, without changing its type', async () => {
    const user = userEvent.setup();
    let id = '';
    function Editing() {
      return <MomentTemplateScreen templateId={id} />;
    }
    const { mock } = await renderApp(<Editing />, {
      setup: async (server) => {
        ({ id } = await server.client.momentTemplates.create(retreat));
      },
    });

    expect(await screen.findByLabelText('Nome do template')).toHaveProperty(
      'value',
      'Retiro curto',
    );
    expect(screen.queryByLabelText('Tipo de evento')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Remover o momento Acolhida' }));
    await user.click(screen.getByRole('button', { name: 'Salvar template' }));

    await waitFor(async () =>
      expect((await mock.client.momentTemplates.list())[0]?.moments).toEqual(['Envio']),
    );
  });

  it.each(['Salvar nome', '{Enter}'])(
    'renames a moment without sending the form (%s)',
    async (how) => {
      const user = userEvent.setup();
      const { container } = await renderApp(<MomentTemplateScreen templateId={null} />);
      await user.selectOptions(await screen.findByLabelText('Tipo de evento'), 'Casamento');
      await user.type(screen.getByLabelText('Nome do novo momento'), 'Um');
      await user.click(screen.getByRole('button', { name: 'Adicionar momento' }));
      await user.click(screen.getByRole('button', { name: 'Renomear o momento Um' }));

      // Um formulário dentro do outro recarrega a página no navegador e perde o que não foi salvo.
      expect(container.querySelector('form form')).toBeNull();
      const name = screen.getByLabelText('Novo nome de Um');
      await user.clear(name);
      await user.type(name, 'Entrada dos noivos');
      if (how === '{Enter}') await user.keyboard(how);
      else await user.click(screen.getByRole('button', { name: how }));

      expect(screen.getByRole('heading', { name: 'Entrada dos noivos' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Criar template' })).toBeTruthy();
    },
  );

  it('says when the template is gone', async () => {
    await renderApp(<MomentTemplateScreen templateId="gone" />);

    expect(await screen.findByText('Template não encontrado')).toBeTruthy();
  });
});
