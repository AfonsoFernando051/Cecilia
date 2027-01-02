import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { MinistryScreen } from './ministry-screen';

const { ministries, users, roles } = MOCK_IDS;
const open = (userId: string = users.ana) => renderApp(<MinistryScreen />, { userId });
const ready = () => screen.findByText('Bruno Lima');

describe('MinistryScreen', () => {
  it('lets a manager change a member role', async () => {
    const { mock } = await open();
    await ready();

    await fireEvent.press(screen.getByLabelText('Papel de Bruno Lima: Músicos'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Vocal' }));
    expect(await screen.findByText('Papel atualizado.')).toBeTruthy();

    await waitFor(async () => {
      const detail = await mock.client.ministries.get(ministries.parish);
      expect(detail.members.find((m) => m.displayName === 'Bruno Lima')?.roleId).toBe(
        roles.parishVocal,
      );
    });
  });

  it('shows no community on the ministry page', async () => {
    await open();

    await ready();
    expect(screen.getByText('Ministério de Música Exemplo')).toBeTruthy();
    expect(screen.queryByText(/Comunidade/)).toBeNull();
  });

  it('keeps at least one administrator', async () => {
    await open();
    await ready();

    await fireEvent.press(screen.getByLabelText('Papel de Ana Ribeiro: Coordenação'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Músicos' }));

    expect(await screen.findByText(/ao menos um administrador/)).toBeTruthy();
  });

  it('removes a member after confirmation', async () => {
    await open();
    await ready();

    await fireEvent.press(screen.getByRole('button', { name: 'Remover Bruno Lima' }));
    expect(screen.getByText(/Os links de convite continuam valendo/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remover membro' }));
    expect(await screen.findByText('Membro removido.')).toBeTruthy();

    await waitFor(() => expect(screen.queryByText('Bruno Lima')).toBeNull());
  });

  it('changes the capabilities of a role', async () => {
    const { mock } = await open();
    await ready();

    await fireEvent(screen.getByLabelText('Músicos: Editar repertórios'), 'valueChange', true);
    expect(await screen.findByText('Permissões atualizadas.')).toBeTruthy();

    await waitFor(async () => {
      const detail = await mock.client.ministries.get(ministries.parish);
      expect(detail.roles.find((r) => r.id === roles.parishMusicians)?.capabilities).toContain(
        'manage_setlists',
      );
    });
  });

  it('creates and revokes invitations, showing a code only when created', async () => {
    const { mock } = await open();
    await ready();
    expect(screen.getByText('Válido')).toBeTruthy();
    // O código é segredo: a lista não mostra ID nem código (BR13).
    expect(screen.queryByText('invitation-pending')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /^Revogar convite para Músicos/ }));
    await waitFor(() => expect(screen.queryByText('Válido')).toBeNull());
    expect(await screen.findByText('Convite revogado.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Gerar convite' }));

    expect(await screen.findByText(/Convite criado.*não será mostrado de novo/)).toBeTruthy();
    const code = screen.getByTestId('invitation-code').props.children as string;
    await expect(mock.client.ministries.acceptInvitation(code)).resolves.toMatchObject({
      id: ministries.parish,
    });
  });

  it('is read-only for members without permission', async () => {
    await open(users.bruno);
    await ready();

    expect(screen.queryByRole('button', { name: 'Gerar convite' })).toBeNull();
    expect(screen.getByText(/Somente a coordenação/)).toBeTruthy();
  });

  it('lets a member without permissions leave after confirming (BR87)', async () => {
    const { mock } = await open(users.bruno);
    await ready();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair do ministério' }));
    expect(screen.getByText(/perde o acesso aos eventos e repertórios/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByText(/Só você vê os eventos e repertórios/)).toBeTruthy();
    const mine = await mock.client.ministries.listMine();
    expect(mine.map(({ ministry }) => ministry.id)).not.toContain(ministries.parish);
  });

  it('tells the last administrator to pass the coordination on before leaving', async () => {
    await open();
    await ready();

    await fireEvent.press(screen.getByRole('button', { name: 'Sair do ministério' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByText(/única pessoa que administra/)).toBeTruthy();
    expect(screen.getByText('Bruno Lima')).toBeTruthy();
  });
});
