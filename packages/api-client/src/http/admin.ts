import type { SignupNoticePreferences, User } from '@missa/domain';
import type {
  AdminApi,
  LinkFillRequest,
  LinkFillStatus,
  Page,
  UsageReport,
  UsageWeek,
} from '../ports';
import { requester, type Send } from './http';
import { flag, integer, listOf, nullable, oneOf, parseUser, record, text } from './responses';

function parsePageOfUsers(value: unknown): Page<User> {
  const found = record(value);
  return {
    items: listOf(parseUser)(found.items),
    page: integer(found.page),
    pageSize: integer(found.pageSize),
    total: integer(found.total),
  };
}

const LINK_FILL_STATES = ['open', 'completed'] as const;
/** Os dois serviços, nesta ordem; um serviço ausente na resposta é resposta inesperada. */
const perService = <Item>(value: unknown, parse: (item: unknown) => Item) => {
  const found = record(value);
  return { youtube: parse(found.youtube), spotify: parse(found.spotify) };
};

function parseLinkFillRequest(value: unknown): LinkFillRequest {
  const found = record(value);
  return {
    id: text(found.id),
    requestedAt: text(found.requestedAt),
    state: oneOf(LINK_FILL_STATES, found.state),
    filled: perService(found.filled, integer),
    failed: integer(found.failed),
    pausedUntil: perService(found.pausedUntil, nullable(text)),
    completedAt: nullable(text)(found.completedAt),
  };
}

function parseLinkFillStatus(value: unknown): LinkFillStatus {
  const found = record(value);
  return {
    available: perService(found.available, flag),
    request: nullable(parseLinkFillRequest)(found.request),
    remaining: perService(found.remaining, (item) => {
      const remaining = record(item);
      return {
        withoutLink: integer(remaining.withoutLink),
        unsearched: integer(remaining.unsearched),
      };
    }),
  };
}

function parseUsageWeek(value: unknown): UsageWeek {
  const found = record(value);
  return {
    startsOn: text(found.startsOn),
    signUps: integer(found.signUps),
    firstEvents: integer(found.firstEvents),
    eventsCreated: integer(found.eventsCreated),
    setlistsPublished: integer(found.setlistsPublished),
    activeMinistries: integer(found.activeMinistries),
    invitationsCreated: integer(found.invitationsCreated),
    ministryEntries: nullable(integer)(found.ministryEntries),
  };
}

function parseUsage(value: unknown): UsageReport {
  const found = record(value);
  return {
    accounts: integer(found.accounts),
    ministries: integer(found.ministries),
    regularMinistries: integer(found.regularMinistries),
    weeks: listOf(parseUsageWeek)(found.weeks),
  };
}

function parseSignupNotices(value: unknown): SignupNoticePreferences {
  const { push, email } = record(value);
  return { push: flag(push), email: flag(email) };
}

/** Exclusivo de administradores da plataforma: o servidor recusa os demais. */
export function createHttpAdminApi(send: Send): AdminApi {
  const ask = requester(send);
  return {
    // A busca vai no corpo: nome e e-mail não podem ficar no endereço, que proxies registram.
    searchUsers: ({ query, page, pageSize }) =>
      ask('/admin/users/search', parsePageOfUsers, {
        method: 'POST',
        body: { query, page, pageSize },
      }),
    setRole: (userId, role, granted) =>
      ask(`/admin/users/${encodeURIComponent(userId)}/roles/${role}`, parseUser, {
        method: 'PUT',
        body: { granted },
      }),
    linkFillStatus: () => ask('/admin/catalog/link-fill', parseLinkFillStatus),
    requestLinkFill: () =>
      ask('/admin/catalog/link-fill', parseLinkFillStatus, { method: 'POST' }, 202),
    usage: () => ask('/admin/usage', parseUsage),
    signupNotices: () => ask('/admin/signup-notices', parseSignupNotices),
    changeSignupNotices: ({ push, email }) =>
      ask('/admin/signup-notices', parseSignupNotices, { method: 'PUT', body: { push, email } }),
  };
}
