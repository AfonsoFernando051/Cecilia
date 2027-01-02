import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { MinistriesScreen } from './ministries-screen';
import { MinistryScreen } from './ministry-screen';

const { ministries, users, roles } = MOCK_IDS;
const open = (userId: string = users.ana) =>
  renderApp(<MinistryScreen ministryId={ministries.parish} />, { userId });
const members = () => screen.findByRole('list', { name: 'Membros' });
const invitations = () => screen.findByRole('list', { name: 'Convites' });

describe('MinistriesScreen', () => {
  it('lists my ministries with my role and offers to create or join another', async () => {
    await renderApp(<MinistriesScreen />);

    const list = await screen.findByRole('list', { name: 'Meus ministérios' });
    // Os dois ministérios e o espaço pessoal.
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(within(list).getByText('Meu espaço')).toBeTruthy();
    expect(within(list).getByText(/Músicos/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Criar ou entrar em outro' }).getAttribute('href'),
    ).toBe('/ministries/join');
  });
});

describe('ministry as the only unit of organization', () => {
  it('counts a single member in the singular', async () => {
    await renderApp(<MinistriesScreen />, {
      setup: (mock) => mock.client.ministries.create({ name: 'Grupo Novo' }),
    });

    expect(await screen.findByText('Coordenação · 1 membro')).toBeTruthy();
  });

  it('lists and details ministries without a community', async () => {
    await renderApp(<MinistriesScreen />);
    const list = await screen.findByRole('list', { name: 'Meus ministérios' });
    expect(within(list).getByText('Coordenação · 3 membros')).toBeTruthy();
    expect(screen.queryByText(/Comunidade/)).toBeNull();
  });

  it('shows no community on the ministry page', async () => {
    await open();

    await members();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Ministério de Música Exemplo' }),
    ).toBeTruthy();
    expect(screen.queryByText(/Comunidade/)).toBeNull();
  });
});

describe('MinistryScreen', () => {
  it('lets a manager change a member role', async () => {
    const user = userEvent.setup();
    const { mock } = await open();
    await members();

    await user.selectOptions(screen.getByLabelText('Papel de Bruno Lima'), roles.parishVocal);
    expect(await screen.findByText('Papel atualizado.')).toBeTruthy();

    await waitFor(async () => {
      const detail = await mock.client.ministries.get(ministries.parish);
      expect(detail.members.find((m) => m.displayName === 'Bruno Lima')?.roleId).toBe(
        roles.parishVocal,
      );
    });
  });

  it('keeps at least one administrator', async () => {
    const user = userEvent.setup();
    await open();
    await members();

    await user.selectOptions(screen.getByLabelText('Papel de Ana Ribeiro'), roles.parishMusicians);

    expect(await screen.findByText(/ao menos um administrador/)).toBeTruthy();
  });

  it('warns that the invitation links still work for whoever is removed, until revoked', async () => {
    const user = userEvent.setup();
    await open();
    await members();
    const warning = /Os links de convite continuam valendo/;

    await user.click(screen.getByRole('button', { name: 'Remover Bruno Lima' }));
    expect(within(await screen.findByRole('dialog')).getByText(warning)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));

    for (const revoke of screen.getAllByRole('button', { name: /^Revogar convite/ })) {
      await user.click(revoke);
      await screen.findByText('Convite revogado.');
    }
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Revogar convite/ })).toBeNull(),
    );
    await user.click(screen.getByRole('button', { name: 'Remover Bruno Lima' }));
    expect(within(await screen.findByRole('dialog')).queryByText(warning)).toBeNull();
  });

  it('removes a member after confirmation', async () => {
    const user = userEvent.setup();
    await open();
    await members();

    await user.click(screen.getByRole('button', { name: 'Remover Bruno Lima' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover membro' }),
    );

    expect(await screen.findByText('Membro removido.')).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remover Bruno Lima' })).toBeNull(),
    );
  });

  it('changes the capabilities of a role', async () => {
    const user = userEvent.setup();
    const { mock } = await open();
    await members();
    const role = screen.getByRole('group', { name: 'Músicos' });

    await user.click(within(role).getByRole('checkbox', { name: 'Editar repertórios' }));
    expect(await screen.findByText('Permissões atualizadas.')).toBeTruthy();

    await waitFor(async () => {
      const detail = await mock.client.ministries.get(ministries.parish);
      expect(detail.roles.find((r) => r.id === roles.parishMusicians)?.capabilities).toContain(
        'manage_setlists',
      );
    });
  });

  it('shows invitation states and revokes a valid one', async () => {
    const user = userEvent.setup();
    await open();

    const list = await invitations();
    expect(within(list).getByText('Válido')).toBeTruthy();
    expect(within(list).getByText('Expirado')).toBeTruthy();
    expect(within(list).getByText('Revogado')).toBeTruthy();
    // O link não vence; só o convite antigo, de quando havia prazo, mostra um (BR13).
    expect(within(list).getAllByText(/não vence$/)).toHaveLength(2);
    expect(within(list).getAllByText(/vence .*20 de nov/)).toHaveLength(1);
    // O código é segredo: depois de criado, nem o ID nem o código aparecem na lista (BR13).
    expect(within(list).queryByText('invitation-pending')).toBeNull();
    await user.click(within(list).getByRole('button', { name: /Revogar convite para Músicos/ }));

    await waitFor(() => expect(within(list).queryByText('Válido')).toBeNull());
    expect(await screen.findByText('Convite revogado.')).toBeTruthy();
  });

  it('says that the link serves many people and does not expire, before creating it', async () => {
    await open();
    await invitations();

    expect(screen.getByText(/serve para várias pessoas e não vence/)).toBeTruthy();
  });

  it('creates an invitation and shows its code only then', async () => {
    const user = userEvent.setup();
    const { mock } = await open();
    const list = await invitations();

    await user.selectOptions(screen.getByLabelText('Papel do convite'), roles.parishVocal);
    await user.click(screen.getByRole('button', { name: 'Gerar convite' }));

    const message = await screen.findByText(/Convite criado/);
    expect(message.textContent).toMatch(/não será mostrado de novo/);
    const code = message.querySelector('code')?.textContent ?? '';
    expect(code).not.toBe('');
    expect(within(list).queryByText(code)).toBeNull();
    await expect(mock.client.ministries.acceptInvitation(code)).resolves.toMatchObject({
      id: ministries.parish,
    });
  });

  it('shows progress and prevents a second invite while one is being generated', async () => {
    const user = userEvent.setup();
    let release = () => {};
    const waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { mock } = await open();
    const create = mock.client.ministries.createInvitation;
    const issue = vi
      .spyOn(mock.client.ministries, 'createInvitation')
      .mockImplementation(async (...args) => {
        await waiting;
        return create(...args);
      });
    try {
      const button = await screen.findByRole('button', { name: 'Gerar convite' });
      await user.click(button);
      const pending = screen.getByRole('button', { name: 'Gerando convite…' });
      expect(pending).toHaveProperty('disabled', true);
      await user.click(pending);
      expect(issue).toHaveBeenCalledTimes(1);
    } finally {
      release();
    }
    expect(await screen.findByText(/Convite criado/)).toBeTruthy();
  });

  it('shows a read-only view to members without permission', async () => {
    await open(users.bruno);

    expect(await members()).toBeTruthy();
    expect(screen.queryByLabelText('Papel de Ana Ribeiro')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Convites' })).toBeNull();
    expect(screen.getByText(/somente a coordenação/i)).toBeTruthy();
  });

  it('lets a member without permissions leave after confirming (BR87)', async () => {
    const user = userEvent.setup();
    const { mock } = await open(users.bruno);
    await members();

    await user.click(screen.getByRole('button', { name: 'Sair do ministério' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sair do ministério' });
    expect(within(dialog).getByText(/perde o acesso aos eventos e repertórios/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/ministries'));
    const mine = await mock.client.ministries.listMine();
    expect(mine.map(({ ministry }) => ministry.id)).not.toContain(ministries.parish);
  });

  it('stays in the ministry when the person goes back', async () => {
    const user = userEvent.setup();
    const { mock } = await open(users.bruno);
    await members();
    const leave = vi.spyOn(mock.client.ministries, 'leave');

    await user.click(screen.getByRole('button', { name: 'Sair do ministério' }));
    await user.click(await screen.findByRole('button', { name: 'Voltar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(leave).not.toHaveBeenCalled();
  });

  it('tells the last administrator to pass the coordination on before leaving', async () => {
    const user = userEvent.setup();
    await open();
    await members();

    await user.click(screen.getByRole('button', { name: 'Sair do ministério' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sair' }),
    );

    expect((await screen.findByRole('alert')).textContent).toMatch(/única pessoa que administra/);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('refuses ministries the user does not belong to', async () => {
    await renderApp(<MinistryScreen ministryId={ministries.youth} />, { userId: users.bruno });

    expect(await screen.findByText('Sem permissão')).toBeTruthy();
  });
});
