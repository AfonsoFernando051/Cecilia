import type { User } from '@missa/domain';
import type { AdminApi, Page } from '../ports';
import { requester, type Send } from './http';
import { integer, listOf, parseUser, record } from './responses';

function parsePageOfUsers(value: unknown): Page<User> {
  const found = record(value);
  return {
    items: listOf(parseUser)(found.items),
    page: integer(found.page),
    pageSize: integer(found.pageSize),
    total: integer(found.total),
  };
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
  };
}
