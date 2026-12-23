import type { Ministry } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { refusalOf } from '../../kernel/application/fakes';
import { COORDINATOR, InMemoryMemberships, MINISTRY, twoMembers } from './fakes';
import { MinistryAccess } from './ministry-access';

describe('MinistryAccess.sharingName (BR40)', () => {
  it('names a group by the ministry', async () => {
    const access = new MinistryAccess(new InMemoryMemberships(twoMembers()));

    expect(await access.sharingName(MINISTRY.id)).toEqual({
      name: 'Ministério de Música',
      personal: false,
    });
  });

  it('names a personal space by the person, not by "Meu espaço"', async () => {
    const space: Ministry = { id: 'space-1', name: 'Meu espaço', kind: 'personal' };
    const owner = twoMembers().members.filter((member) => member.userId === COORDINATOR);
    const access = new MinistryAccess(
      new InMemoryMemberships({ roles: twoMembers().roles, members: owner }, space),
    );

    expect(await access.sharingName(space.id)).toEqual({ name: 'Ana', personal: true });
  });

  it('does not name a ministry that does not exist', async () => {
    const access = new MinistryAccess(new InMemoryMemberships(twoMembers()));

    expect(await refusalOf(access.sharingName('unknown'))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });
});
