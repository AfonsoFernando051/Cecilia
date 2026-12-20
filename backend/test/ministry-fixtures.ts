import type { MinistryDetail } from '@missa/api-client';
import type { Invitation, Ministry } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import type { Harness } from './harness';

/** Como a API responde: sempre com uma data, que os apps já instalados exigem (ADR-047). */
export type IssuedInvitation = Invitation & { readonly expiresAt: string; readonly code: string };

export const roleNamed = (found: MinistryDetail, name: string) => {
  const role = found.roles.find((candidate) => candidate.name === name);
  if (!role) throw new Error(`Papel ausente: ${name}`);
  return role.id;
};

export const errorMessage = async (response: Response) =>
  ((await response.json()) as { message: string }).message;

/** Preparação comum pela própria API. `harness` é lido a cada uso: nasce no `beforeAll`. */
export function ministryFixtures(harness: () => Harness) {
  /** Conta nova com sessão; cada teste usa as suas para não depender de ordem. */
  async function account() {
    const token = await harness().signToken(`account-${randomUUID()}`);
    const me = (await (await harness().request('/me', token)).json()) as { id: string };
    return { token, userId: me.id };
  }

  async function createMinistry(token: string): Promise<Ministry> {
    const response = await harness().request('/ministries', token, {
      body: { name: 'Coro de teste' },
    });
    return (await response.json()) as Ministry;
  }

  async function detail(token: string, ministryId: string): Promise<MinistryDetail> {
    const response = await harness().request(`/ministries/${ministryId}`, token);
    expect(response.status).toBe(200);
    return (await response.json()) as MinistryDetail;
  }

  const invite = (token: string, ministryId: string, roleId: string) =>
    harness().request(`/ministries/${ministryId}/invitations`, token, { body: { roleId } });

  const accept = (token: string, code: string) =>
    harness().request('/invitations/accept', token, { body: { code } });

  /** Ministério com a coordenação e mais uma pessoa que entrou por convite. */
  async function ministryWith(roleName: string) {
    const admin = await account();
    const ministry = await createMinistry(admin.token);
    const roleId = roleNamed(await detail(admin.token, ministry.id), roleName);
    const issued = (await (
      await invite(admin.token, ministry.id, roleId)
    ).json()) as IssuedInvitation;
    const guest = await account();
    expect((await accept(guest.token, issued.code)).status).toBe(200);
    const found = await detail(admin.token, ministry.id);
    const member = (userId: string) => {
      const match = found.members.find((candidate) => candidate.userId === userId);
      if (!match) throw new Error('Membro ausente');
      return match.id;
    };
    return {
      admin,
      guest,
      ministry,
      found,
      adminMemberId: member(admin.userId),
      guestMemberId: member(guest.userId),
    };
  }

  const preview = (token: string, code: string) =>
    harness().request('/invitations/preview', token, { body: { code } });

  /** Gera um link para o papel e devolve a resposta da API. */
  const issue = async (token: string, ministryId: string, roleId: string) =>
    (await (await invite(token, ministryId, roleId)).json()) as IssuedInvitation;

  return { account, createMinistry, detail, invite, issue, preview, accept, ministryWith };
}
