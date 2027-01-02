import {
  CAPABILITIES,
  MINISTRY_KINDS,
  type Invitation,
  type Member,
  type MembershipChange,
  type Ministry,
  type Role,
} from '@missa/domain';
import { NO_DEADLINE } from '../invitation-deadline';
import type {
  InvitationPreview,
  IssuedInvitation,
  MinistriesApi,
  MinistryDetail,
  MinistrySummary,
} from '../ports';
import { requester, type Send } from './http';
import { flag, integer, listOf, oneOf, record, text } from './responses';

const capabilities = listOf((value) => oneOf(CAPABILITIES, value));

function parseMinistry(value: unknown): Ministry {
  const { id, name, kind } = record(value);
  return { id: text(id), name: text(name), kind: oneOf(MINISTRY_KINDS, kind) };
}

function parseRole(value: unknown): Role {
  const role = record(value);
  return {
    id: text(role.id),
    name: text(role.name),
    capabilities: capabilities(role.capabilities),
  };
}

function parseMember(value: unknown): Member {
  const { id, userId, displayName, roleId, status } = record(value);
  return {
    id: text(id),
    userId: text(userId),
    displayName: text(displayName),
    roleId: text(roleId),
    status: oneOf(['active', 'revoked'], status),
  };
}

const SINGLE_USE_VALIDITY_MS = 7 * 24 * 60 * 60 * 1000;

/** A API anterior aos links de grupo não diz a criação; nela, todo convite valia sete dias. */
const creationFrom = (deadline: string): string =>
  new Date(new Date(deadline).getTime() - SINGLE_USE_VALIDITY_MS).toISOString();

function parseInvitation(value: unknown): Invitation {
  const { id, ministryId, roleId, status, createdAt, expiresAt } = record(value);
  const deadline = text(expiresAt);
  return {
    id: text(id),
    ministryId: text(ministryId),
    roleId: text(roleId),
    status: oneOf(['pending', 'accepted', 'revoked'], status),
    createdAt: createdAt === undefined ? creationFrom(deadline) : text(createdAt),
    expiresAt: deadline === NO_DEADLINE ? null : deadline,
  };
}

const parseIssuedInvitation = (value: unknown): IssuedInvitation => ({
  ...parseInvitation(value),
  code: text(record(value).code),
});

function parsePreview(value: unknown): InvitationPreview {
  const { ministry, roleName, alreadyMember } = record(value);
  return {
    ministry: parseMinistry(ministry),
    roleName: text(roleName),
    alreadyMember: flag(alreadyMember),
  };
}

function parseSummary(value: unknown): MinistrySummary {
  const summary = record(value);
  return {
    ministry: parseMinistry(summary.ministry),
    roleName: text(summary.roleName),
    capabilities: capabilities(summary.capabilities),
    memberCount: integer(summary.memberCount),
  };
}

function parseDetail(value: unknown): MinistryDetail {
  const detail = record(value);
  return {
    ministry: parseMinistry(detail.ministry),
    members: listOf(parseMember)(detail.members),
    roles: listOf(parseRole)(detail.roles),
    invitations: listOf(parseInvitation)(detail.invitations),
    myCapabilities: capabilities(detail.myCapabilities),
  };
}

const nothing = () => undefined;

const segment = encodeURIComponent;
const ministryPath = (ministryId: string) => `/ministries/${segment(ministryId)}`;

/** A API tem uma rota para o membro e outra para as capacidades do papel. */
function changeRequest(ministryId: string, change: MembershipChange) {
  const base = ministryPath(ministryId);
  if (change.kind === 'set-role-capabilities') {
    return {
      path: `${base}/roles/${segment(change.roleId)}/capabilities`,
      request: { method: 'PUT', body: { capabilities: change.capabilities } },
    } as const;
  }
  const body = change.kind === 'assign-role' ? { roleId: change.roleId } : { status: 'revoked' };
  return {
    path: `${base}/members/${segment(change.memberId)}`,
    request: { method: 'PATCH', body },
  } as const;
}

export function createHttpMinistriesApi(send: Send): MinistriesApi {
  const ask = requester(send);
  return {
    listMine: () => ask('/ministries', listOf(parseSummary)),
    get: (ministryId) => ask(ministryPath(ministryId), parseDetail),
    create: ({ name }) =>
      ask('/ministries', parseMinistry, { method: 'POST', body: { name } }, 201),
    openPersonalSpace: () => ask('/me/personal-space', parseMinistry, { method: 'PUT' }),
    applyChange(ministryId, change) {
      const { path, request } = changeRequest(ministryId, change);
      return ask(path, parseDetail, request);
    },
    leave: (ministryId) =>
      ask(`${ministryPath(ministryId)}/leave`, nothing, { method: 'POST' }, 204),
    createInvitation: (ministryId, roleId) =>
      ask(
        `${ministryPath(ministryId)}/invitations`,
        parseIssuedInvitation,
        { method: 'POST', body: { roleId } },
        201,
      ),
    revokeInvitation: (ministryId, invitationId) =>
      ask(
        `${ministryPath(ministryId)}/invitations/${segment(invitationId)}/revoke`,
        parseInvitation,
        { method: 'POST' },
      ),
    previewInvitation: (code) =>
      ask('/invitations/preview', parsePreview, { method: 'POST', body: { code } }),
    acceptInvitation: (code) =>
      ask('/invitations/accept', parseMinistry, { method: 'POST', body: { code } }),
  };
}
