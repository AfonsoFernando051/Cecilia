import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { ReviewDecision } from '@missa/domain';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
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
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

describe('MomentTemplatesScreen (BR73)', () => {
  it('tells there is no template yet and leads to a new one', async () => {
    await renderApp(<MomentTemplatesScreen />);

    expect(await screen.findByText('Nenhum template ainda')).toBeTruthy();
    await press('Novo template');
    expect(router.push).toHaveBeenLastCalledWith('/moment-templates/new');
  });

  it('shows what each template has, copies it and asks before deleting', async () => {
    await renderApp(<MomentTemplatesScreen />, { setup: withRetreat });
    expect(await screen.findByText('Retiro · 2 momentos')).toBeTruthy();
    expect(screen.getByText('Acolhida · Envio')).toBeTruthy();

    await press('Copiar Retiro curto');
    expect(await screen.findByText('Cópia de Retiro curto')).toBeTruthy();

    await press('Excluir Retiro curto');
    expect(screen.getByText(/continuam como estão/)).toBeTruthy();
    await press('Excluir template');
    await waitFor(() => expect(screen.queryByText('Retiro curto')).toBeNull());
    expect(screen.getByText('Cópia de Retiro curto')).toBeTruthy();
  });
});

/** O template de Ana, enviado e decidido pela moderação. */
const decided = (decision: ReviewDecision) => async (mock: MockApiClient) => {
  const { id } = await mock.client.momentTemplates.create(retreat);
  await mock.client.momentTemplates.submit(id);
  await mock.controls.signInAs(MOCK_IDS.users.carla);
  const [sent] = (await mock.client.moderation.templates()).submissions;
  await mock.client.moderation.reviewTemplate(sent?.template.id ?? '', decision);
  await mock.controls.signInAs(MOCK_IDS.users.ana);
};

describe('sharing a template with everyone (BR78)', () => {
  it('warns about names of people before sending, and lets the author cancel', async () => {
    await renderApp(<MomentTemplatesScreen />, { setup: withRetreat });
    expect(await screen.findByText('Só para você')).toBeTruthy();

    await press('Compartilhar com todos: Retiro curto');
    expect(screen.getByText(/nomes de pessoas, como os dos noivos/)).toBeTruthy();
    await press('Enviar para análise');

    expect(await screen.findByText('Em análise')).toBeTruthy();
    await press('Cancelar envio: Retiro curto');
    expect(await screen.findByText('Só para você')).toBeTruthy();
  });

  it('shows why the moderation refused it', async () => {
    await renderApp(<MomentTemplatesScreen />, {
      setup: decided({ kind: 'reject', reason: 'Já existe um igual' }),
    });

    expect(await screen.findByText('Recusado')).toBeTruthy();
    expect(screen.getByText('Motivo: Já existe um igual')).toBeTruthy();
  });

  it('asks before it stops sharing', async () => {
    await renderApp(<MomentTemplatesScreen />, { setup: decided({ kind: 'approve' }) });
    expect(await screen.findByText('Disponível para todos')).toBeTruthy();

    await press('Parar de compartilhar: Retiro curto');
    expect(screen.getByText(/Ele sai agora da lista de todos/)).toBeTruthy();
    await press('Parar de compartilhar');

    expect(await screen.findByText('Só para você')).toBeTruthy();
  });
});

describe('MomentTemplateScreen (BR73)', () => {
  it('creates a template with its moments in order', async () => {
    const { mock } = await renderApp(<MomentTemplateScreen templateId={null} />);
    await fireEvent.changeText(await screen.findByLabelText('Nome do template'), 'De exemplo');
    await press('Tipo de evento: Retiro');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Casamento' }));
    for (const name of ['Momento um', 'Momento dois']) {
      await fireEvent.changeText(screen.getByLabelText('Nome do novo momento'), name);
      await press('Adicionar momento');
    }
    await press('Subir o momento Momento dois');
    await press('Criar template');

    await waitFor(async () =>
      expect(await mock.client.momentTemplates.list()).toMatchObject([
        { type: 'wedding', name: 'De exemplo', moments: ['Momento dois', 'Momento um'] },
      ]),
    );
    expect(router.back).toHaveBeenCalled();
  });

  it('marks the moments of a mass, in the order of the rite', async () => {
    const { mock } = await renderApp(<MomentTemplateScreen templateId={null} />);
    await fireEvent.changeText(await screen.findByLabelText('Nome do template'), 'De exemplo');
    await press('Tipo de evento: Retiro');
    await fireEvent.press(await screen.findByRole('radio', { name: 'Missa' }));
    expect(screen.queryByLabelText('Nome do novo momento')).toBeNull();

    await fireEvent(screen.getByRole('switch', { name: 'Final' }), 'valueChange', true);
    await fireEvent(screen.getByRole('switch', { name: 'Entrada' }), 'valueChange', true);
    await press('Criar template');

    await waitFor(async () =>
      expect(await mock.client.momentTemplates.list()).toMatchObject([
        { type: 'mass', moments: ['entrance', 'final'] },
      ]),
    );
  });

  it('edits one that exists, without changing its type', async () => {
    let id = '';
    function Editing() {
      return <MomentTemplateScreen templateId={id} />;
    }
    const { mock } = await renderApp(<Editing />, {
      setup: async (server) => {
        ({ id } = await server.client.momentTemplates.create(retreat));
      },
    });

    expect((await screen.findByLabelText('Nome do template')).props.value).toBe('Retiro curto');
    expect(screen.queryByRole('button', { name: /Tipo de evento/ })).toBeNull();
    await press('Remover o momento Acolhida');
    await press('Salvar template');

    await waitFor(async () =>
      expect((await mock.client.momentTemplates.list())[0]?.moments).toEqual(['Envio']),
    );
  });

  it('says when the template is gone', async () => {
    await renderApp(<MomentTemplateScreen templateId="gone" />);

    expect(await screen.findByText('Template não encontrado')).toBeTruthy();
  });
});
