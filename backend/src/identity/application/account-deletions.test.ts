import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import type { Member, Role, User } from '@missa/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { AccountDeletions } from './account-deletions';
import { AttemptLimiter, DEFAULT_ATTEMPT_LIMITS } from './attempt-limiter';
import type {
  AccountDeletionRepository,
  AccountMemberships,
  CancelOutcome,
  MinistryOfAccount,
} from './ports';

const ana: User = {
  id: 'ana',
  displayName: 'Ana',
  email: 'ana@x.test',
  isModerator: false,
  isAdmin: false,
};
const ADDRESS = '203.0.113.7';
const PURGE_AFTER = new Date('2026-12-22T12:00:00.000Z');

const roles: Role[] = [
  { id: 'admin', name: 'Coordenação', capabilities: ['manage_members'] },
  { id: 'music', name: 'Músicos', capabilities: [] },
];
const member = (userId: string, roleId: string): Member => ({
  id: `member-${userId}`,
  userId,
  displayName: userId,
  roleId,
  status: 'active',
});

describe('AccountDeletions', () => {
  /** O que foi feito, na ordem. */
  let done: string[];
  let storedHash: string | null;
  let ministries: MinistryOfAccount[];
  let adminIds: string[];
  let due: string[];
  let cancelOutcome: CancelOutcome;
  let failing: string | null;
  let personalSpace: string | null;
  let transactions: RecordingTransactions;
  let notices: { to: string; graceDays: number; committed: number }[];
  let mailFailure: Error | null;
  let logged: string[];
  let useCase: AccountDeletions;

  const note = (what: string) => {
    done.push(what);
    return Promise.resolve();
  };

  beforeEach(() => {
    done = [];
    storedHash = 'hash(segredo)';
    ministries = [];
    adminIds = [];
    due = [];
    cancelOutcome = 'cancelled';
    failing = null;
    personalSpace = null;
    transactions = new RecordingTransactions();
    notices = [];
    mailFailure = null;
    logged = [];
    const deletions: AccountDeletionRepository = {
      passwordHashOf: () => Promise.resolve(storedHash),
      lockAccount: (userId) => note(`lock ${userId}`),
      schedule: async (userId, graceDays) => {
        await note(`schedule ${userId} ${graceDays}`);
        return PURGE_AFTER;
      },
      cancel: async (userId) => {
        await note(`cancel ${userId}`);
        return cancelOutcome;
      },
      dueAccounts: () => Promise.resolve(due),
      claimDue: (userId) => Promise.resolve(userId !== 'came-back'),
      erase: (userId) => {
        if (userId === failing) return Promise.reject(new Error('boom'));
        return note(`erase ${userId}`);
      },
    };
    const memberships: AccountMemberships = {
      lockMinistriesOf: () => Promise.resolve(ministries),
      suspend: (userId) => note(`suspend ${userId}`),
      restore: (userId) => note(`restore ${userId}`),
      forget: (userId) => note(`forget ${userId}`),
      revokePendingInvitations: (ministryId) => note(`revoke invitations ${ministryId}`),
      personalSpaceOf: () => Promise.resolve(personalSpace),
      dissolve: (ministryId) => note(`dissolve ${ministryId}`),
    };
    const counts = new Map<string, number>();
    useCase = new AccountDeletions({
      deletions,
      memberships,
      platformRoles: { lockAdminIds: () => Promise.resolve(adminIds) },
      accountContents: [{ erase: (userId) => note(`erase playlists of ${userId}`) }],
      spaceContents: [
        { erase: (spaceId) => note(`erase setlists of ${spaceId}`) },
        { erase: (spaceId) => note(`erase events of ${spaceId}`) },
      ],
      sessions: { revokeAllOf: (userId, reason) => note(`revoke ${userId} ${reason}`) },
      resets: { discardTokens: (userId) => note(`discard tokens ${userId}`) },
      passwords: {
        hash: (password) => Promise.resolve(`hash(${password})`),
        matches: (password, stored) => Promise.resolve(stored === `hash(${password})`),
      },
      attempts: new AttemptLimiter(
        {
          count: (key) => {
            const id = JSON.stringify(key);
            counts.set(id, (counts.get(id) ?? 0) + 1);
            return Promise.resolve({ attempts: counts.get(id) ?? 0, retryAfterSeconds: 30 });
          },
          forget: () => Promise.resolve(),
          discardOlderThan: (seconds) => note(`discard attempts ${seconds}`),
        },
        {
          ...DEFAULT_ATTEMPT_LIMITS,
          signInByAccountAndAddress: { attempts: 2, windowSeconds: 60 },
          deletionNoticeByEmail: { attempts: 1, windowSeconds: 60 },
        },
      ),
      mailer: {
        sendAccountDeletionNotice: (message) => {
          if (mailFailure) return Promise.reject(mailFailure);
          notices.push({ ...message, committed: transactions.committed });
          return Promise.resolve();
        },
      },
      errors: { error: (message) => logged.push(message) },
      transactions,
    });
  });

  const ask = (password: string | undefined = 'segredo') =>
    useCase.request(ana, { password, address: ADDRESS });

  describe('request', () => {
    it('locks the account first, then suspends, schedules and ends what is open', async () => {
      expect(await ask()).toBe(PURGE_AFTER);

      expect(done).toEqual([
        'lock ana',
        'suspend ana',
        `schedule ana ${ACCOUNT_DELETION_GRACE_DAYS}`,
        'discard tokens ana',
        'revoke ana account-deletion',
      ]);
      expect(transactions).toMatchObject({ committed: 1, rolledBack: 0 });
    });

    it('does nothing with a wrong password', async () => {
      expect(await refusalOf(ask('outra'))).toEqual({
        kind: 'forbidden',
        code: 'invalid_password',
      });
      expect(done).toEqual([]);
    });

    it('limits how many passwords can be tried', async () => {
      await refusalOf(ask('a'));
      await refusalOf(ask('b'));

      await expect(ask()).rejects.toMatchObject({ retryAfterSeconds: 30 });
      expect(done).toEqual([]);
    });

    it('asks no password of an account without one', async () => {
      storedHash = null;

      await expect(ask(undefined)).resolves.toBe(PURGE_AFTER);
    });

    it('refuses the only administrator while others stay or can return (BR02)', async () => {
      ministries = [
        {
          id: 'coro',
          roles,
          members: [member('ana', 'admin'), { ...member('bia', 'music'), status: 'revoked' }],
          returningUserIds: ['bia'],
        },
      ];

      expect(await refusalOf(ask())).toEqual({ kind: 'conflict', code: 'last_administrator' });
      expect(done).toEqual(['lock ana']);
      expect(transactions.rolledBack).toBe(1);
    });

    it('refuses the only platform administrator (BR24)', async () => {
      adminIds = ['ana'];

      expect(await refusalOf(ask())).toEqual({
        kind: 'conflict',
        code: 'last_platform_administrator',
      });
      expect(done).toEqual([]);
      expect(transactions.rolledBack).toBe(1);
    });

    it('lets an administrator leave while another one stays', async () => {
      adminIds = ['ana', 'bia'];

      await expect(ask()).resolves.toBe(PURGE_AFTER);
    });

    it('revokes the invitations of a ministry that will have nobody', async () => {
      ministries = [
        { id: 'solo', roles, members: [member('ana', 'admin')], returningUserIds: [] },
        {
          id: 'coro',
          roles,
          members: [member('ana', 'admin'), member('bia', 'admin')],
          returningUserIds: [],
        },
      ];

      await ask();

      expect(done.filter((each) => each.startsWith('revoke invitations'))).toEqual([
        'revoke invitations solo',
      ]);
    });
  });

  describe('notice by e-mail', () => {
    /** O envio não segura a resposta: dá a ele a chance de terminar. */
    const settle = () => new Promise((resolve) => setImmediate(resolve));

    it('tells the account how long it has, once the request is recorded', async () => {
      await ask();

      await vi.waitFor(() =>
        expect(notices).toEqual([
          { to: 'ana@x.test', graceDays: ACCOUNT_DELETION_GRACE_DAYS, committed: 1 },
        ]),
      );
    });

    it('is not sent when the request is refused', async () => {
      await refusalOf(ask('outra'));
      await settle();

      expect(notices).toEqual([]);
    });

    it('keeps the request when the delivery fails, logging only the fact', async () => {
      mailFailure = new Error('550 ana@x.test refused');

      await expect(ask()).resolves.toBe(PURGE_AFTER);

      await vi.waitFor(() => expect(logged).toEqual(['Account deletion notice failed']));
    });

    it('stops repeating to the same address, without refusing the request', async () => {
      await ask();
      await settle();

      await expect(ask()).resolves.toBe(PURGE_AFTER);
      await settle();

      expect(notices).toHaveLength(1);
    });
  });

  describe('welcomeBack', () => {
    it('locks the account, cancels and gives the ministries back', async () => {
      await expect(useCase.welcomeBack('ana')).resolves.toBe(true);

      expect(done).toEqual(['lock ana', 'cancel ana', 'restore ana']);
    });

    it('restores nothing when there was no request', async () => {
      cancelOutcome = 'nothing-pending';

      await expect(useCase.welcomeBack('ana')).resolves.toBe(true);

      expect(done).toEqual(['lock ana', 'cancel ana']);
    });

    it('is too late once the deadline passed', async () => {
      cancelOutcome = 'too-late';

      await expect(useCase.welcomeBack('ana')).resolves.toBe(false);

      expect(done).toEqual(['lock ana', 'cancel ana']);
    });
  });

  describe('purgeDue', () => {
    it('erases each due account in its own transaction and drops old attempts', async () => {
      due = ['ana', 'came-back', 'bia'];

      await useCase.purgeDue();

      expect(done).toEqual([
        'lock ana',
        'forget ana',
        'erase playlists of ana',
        'revoke ana account-deletion',
        'erase ana',
        'lock came-back',
        'lock bia',
        'forget bia',
        'erase playlists of bia',
        'revoke bia account-deletion',
        'erase bia',
        'discard attempts 3600',
      ]);
      expect(transactions.committed).toBe(3);
    });

    it('erases what the personal space holds, in the given order, then the space', async () => {
      due = ['ana'];
      personalSpace = 'space-1';

      await useCase.purgeDue();

      expect(done.slice(0, 6)).toEqual([
        'lock ana',
        'forget ana',
        'erase playlists of ana',
        'erase setlists of space-1',
        'erase events of space-1',
        'dissolve space-1',
      ]);
      expect(transactions.committed).toBe(1);
    });

    it('does not let one failing account hold the others', async () => {
      due = ['ana', 'bia'];
      failing = 'ana';

      await expect(useCase.purgeDue()).rejects.toThrow('boom');

      expect(done).toContain('erase bia');
      expect(transactions).toMatchObject({ committed: 1, rolledBack: 1 });
    });
  });
});
