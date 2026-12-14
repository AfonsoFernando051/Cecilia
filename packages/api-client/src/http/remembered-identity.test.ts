import type { User } from '@missa/domain';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../errors';
import type { SessionApi } from '../ports';
import { rememberIdentity, type IdentityStore } from './remembered-identity';

const ana: User = {
  id: 'u1',
  displayName: 'Ana',
  email: 'ana@exemplo.invalid',
  isModerator: false,
  isAdmin: false,
};
const bia: User = { ...ana, id: 'u2', displayName: 'Bia' };

function memoryStore(initial: User | null = null) {
  let kept = initial;
  const store: IdentityStore = {
    read: vi.fn(async () => kept),
    write: vi.fn(async (user: User) => {
      kept = user;
    }),
    clear: vi.fn(async () => {
      kept = null;
    }),
  };
  return { store, kept: () => kept };
}

function setup(me: SessionApi['me'], initial: User | null = null) {
  const listeners = new Set<() => void>();
  const inner = {
    me: vi.fn<SessionApi['me']>(me),
    signIn: vi.fn<SessionApi['signIn']>(async () => bia),
    signUp: vi.fn<SessionApi['signUp']>(async () => bia),
    signOut: vi.fn<SessionApi['signOut']>(async () => undefined),
    requestPasswordReset: vi.fn<SessionApi['requestPasswordReset']>(async () => undefined),
    resetPassword: vi.fn<SessionApi['resetPassword']>(async () => undefined),
    requestAccountDeletion: vi.fn<SessionApi['requestAccountDeletion']>(async () => ({
      purgeAfter: '2026-12-22T12:00:00.000Z',
    })),
    signInWithGoogle: vi.fn<SessionApi['signInWithGoogle']>(async () => bia),
    signInMethods: vi.fn<SessionApi['signInMethods']>(async () => ({
      password: true,
      google: false,
    })),
    linkGoogle: vi.fn<SessionApi['linkGoogle']>(async () => undefined),
    createPassword: vi.fn<SessionApi['createPassword']>(async () => undefined),
    send: vi.fn(async () => ({ status: 200, body: undefined })),
    onEnded: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } satisfies SessionApi & { send: unknown };
  const memory = memoryStore(initial);
  return {
    inner,
    ...memory,
    session: rememberIdentity(inner, memory.store),
    endSession: () => listeners.forEach((listener) => listener()),
  };
}

const unreachable =
  (kind: 'network' | 'server' = 'network') =>
  async () => {
    throw new ApiError(kind);
  };

describe('rememberIdentity', () => {
  it('remembers who the server says the account is', async () => {
    const { session, kept } = setup(async () => ana);

    expect(await session.me()).toEqual(ana);
    expect(kept()).toEqual(ana);
  });

  it('answers with the remembered account when the server cannot be reached', async () => {
    for (const kind of ['network', 'server'] as const) {
      const { session } = setup(unreachable(kind), ana);

      expect(await session.me(), kind).toEqual(ana);
    }
  });

  it('does not invent an account when nothing was remembered', async () => {
    const { session } = setup(unreachable());

    await expect(session.me()).rejects.toMatchObject({ kind: 'network' });
  });

  it('forgets the account when the server says nobody is signed in', async () => {
    const { session, kept } = setup(async () => null, ana);

    expect(await session.me()).toBeNull();
    expect(kept()).toBeNull();
  });

  it('does not take other failures for being offline', async () => {
    for (const kind of ['unauthorized', 'forbidden', 'rate_limited'] as const) {
      const { session, kept } = setup(async () => {
        throw new ApiError(kind);
      }, ana);

      await expect(session.me(), kind).rejects.toMatchObject({ kind });
      expect(kept(), kind).toEqual(ana);
    }
  });

  it('prefers what the server says over what was remembered', async () => {
    const { session, kept } = setup(async () => bia, ana);

    expect(await session.me()).toEqual(bia);
    expect(kept()).toEqual(bia);
  });

  it('remembers the account after signing in, signing up and signing in with Google', async () => {
    for (const enter of ['signIn', 'signUp', 'signInWithGoogle'] as const) {
      const { session, kept } = setup(async () => null);
      if (enter === 'signInWithGoogle') await session.signInWithGoogle('token');
      else if (enter === 'signIn') await session.signIn({ email: 'a@b.c', password: 'x' });
      else await session.signUp({ displayName: 'Bia', email: 'a@b.c', password: 'x' });

      expect(kept(), enter).toEqual(bia);
    }
  });

  it('forgets the account after signing out, but not when signing out fails', async () => {
    const out = setup(async () => ana, ana);
    await out.session.signOut();
    expect(out.kept()).toBeNull();

    const failed = setup(async () => ana, ana);
    failed.inner.signOut.mockRejectedValueOnce(new ApiError('network'));
    await expect(failed.session.signOut()).rejects.toMatchObject({ kind: 'network' });
    expect(failed.kept()).toEqual(ana);
  });

  it('forgets the account when the server ends the session, and still tells the app', async () => {
    const { session, kept, endSession } = setup(async () => ana, ana);
    const keptWhenTold: Array<User | null> = [];
    const told = vi.fn(() => keptWhenTold.push(kept()));
    const stop = session.onEnded?.(told);

    endSession();

    await vi.waitFor(() => expect(told).toHaveBeenCalledTimes(1));
    expect(keptWhenTold).toEqual([null]);
    stop?.();
    endSession();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(told).toHaveBeenCalledTimes(1);
  });

  it('keeps working when the device cannot store the account', async () => {
    const broken: IdentityStore = {
      read: async () => {
        throw new Error('storage blocked');
      },
      write: async () => {
        throw new Error('storage blocked');
      },
      clear: async () => {
        throw new Error('storage blocked');
      },
    };
    const inner = setup(async () => ana).inner;
    const session = rememberIdentity(inner, broken);

    expect(await session.me()).toEqual(ana);
    expect(await session.signIn({ email: 'a@b.c', password: 'x' })).toEqual(bia);
    await expect(session.signOut()).resolves.toBeUndefined();
    inner.me.mockRejectedValueOnce(new ApiError('network'));
    await expect(session.me()).rejects.toMatchObject({ kind: 'network' });
  });

  it('leaves the authorized requests untouched', () => {
    const { session, inner } = setup(async () => ana);

    expect(session.send).toBe(inner.send);
  });
});

describe('rememberIdentity and a deleted account (ADR-022)', () => {
  function deletedElsewhere(initial: User | null) {
    const deletion = new Set<() => void>();
    const memory = memoryStore(initial);
    const erased: string[] = [];
    const inner = {
      ...setup(async () => null).inner,
      me: async () => {
        deletion.forEach((listener) => listener());
        return null;
      },
      onAccountDeleted: (listener: () => void) => {
        deletion.add(listener);
        return () => deletion.delete(listener);
      },
      requestAccountDeletion: async () => ({ purgeAfter: '2026-12-22T12:00:00.000Z' }),
    };
    const session = rememberIdentity(inner, memory.store, {
      eraseCopies: async (userId) => {
        erased.push(userId);
      },
    });
    return { session, erased, ...memory };
  }

  it('erases the copies of the remembered account before saying nobody is signed in', async () => {
    const { session, erased, kept } = deletedElsewhere(ana);

    await expect(session.me()).resolves.toBeNull();

    expect(erased).toEqual([ana.id]);
    expect(kept()).toBeNull();
  });

  it('erases nothing when the device remembers nobody', async () => {
    const { session, erased } = deletedElsewhere(null);

    await session.me();

    expect(erased).toEqual([]);
  });

  it('forgets who was here once the person asks to delete the account', async () => {
    const { session, kept } = deletedElsewhere(ana);

    await session.requestAccountDeletion();

    expect(kept()).toBeNull();
  });
});
