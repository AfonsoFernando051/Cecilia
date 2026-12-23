import {
  ACCOUNT_DELETION_GRACE_DAYS,
  leavesOthersWithoutAdmin,
  leavesPlatformWithoutAdmin,
  passwordProblem,
  type User,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { SessionApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Autenticação simulada: qualquer senha não vazia é aceita para contas de demonstração. */
export function createSessionApi(ctx: MockContext): SessionApi {
  return {
    async signIn({ email, password }) {
      await ctx.simulate();
      const db = ctx.db();
      const user = db.users.find((u) => u.email === normalizeEmail(email));
      if (!user || password.length === 0) throw new ApiError('unauthorized');
      db.currentUserId = user.id;
      return copy(user);
    },
    async signUp({ displayName, email, password }) {
      await ctx.simulate();
      const db = ctx.db();
      const normalized = normalizeEmail(email);
      if (!displayName.trim() || !normalized.includes('@') || password.length < 8) {
        throw new ApiError('validation');
      }
      if (db.users.some((u) => u.email === normalized)) throw new ApiError('conflict');
      const user: User = {
        id: ctx.createId('user'),
        displayName: displayName.trim(),
        email: normalized,
        isModerator: false,
        isAdmin: false,
      };
      db.users.push(user);
      db.currentUserId = user.id;
      return copy(user);
    },
    async signInWithGoogle() {
      // A demonstração não fala com o Google: ninguém chega aqui por uma tela.
      await ctx.simulate();
      throw new ApiError('server', 'google_sign_in_unavailable');
    },
    async signInMethods() {
      await ctx.simulate();
      const user = ctx.requireUser();
      return { password: true, google: ctx.db().googleLinked.has(user.id) };
    },
    async linkGoogle({ password }) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const { googleLinked } = ctx.db();
      if (password.length === 0) throw new ApiError('forbidden', 'invalid_password');
      if (googleLinked.has(user.id)) throw new ApiError('conflict', 'google_already_in_account');
      googleLinked.add(user.id);
    },
    async createPassword() {
      await ctx.simulate();
      ctx.requireUser();
      // As contas da demonstração entram por senha; nenhuma foi criada pelo Google.
      throw new ApiError('conflict', 'password_already_set');
    },
    async requestPasswordReset(email) {
      await ctx.simulate();
      const address = normalizeEmail(email);
      if (!address.includes('@')) throw new ApiError('validation');
      if (!ctx.db().users.some((user) => normalizeEmail(user.email) === address)) {
        throw new ApiError('not_found', 'account_not_found');
      }
    },
    async resetPassword(token, password) {
      await ctx.simulate();
      // Simulado: não há e-mail nem link de verdade na demonstração.
      if (!token || passwordProblem(password)) throw new ApiError('validation');
    },
    async signOut() {
      ctx.db().currentUserId = null;
    },
    async requestAccountDeletion() {
      await ctx.simulate();
      const user = ctx.requireUser();
      const db = ctx.db();
      const adminIds = db.users.filter((each) => each.isAdmin).map((each) => each.id);
      const leaving = { userId: user.id, role: 'admin', granted: false } as const;
      if (user.isAdmin && leavesPlatformWithoutAdmin(adminIds, leaving)) {
        throw new ApiError('conflict', 'last_platform_administrator');
      }
      const memberships = [...db.memberships.values()];
      if (memberships.some((membership) => leavesOthersWithoutAdmin(membership, user.id))) {
        throw new ApiError('conflict', 'last_administrator');
      }
      // Simulado: não há prazo correndo nem dados a eliminar na demonstração.
      db.currentUserId = null;
      const purgeAfter = new Date(ctx.now().getTime() + ACCOUNT_DELETION_GRACE_DAYS * 86_400_000);
      return { purgeAfter: purgeAfter.toISOString() };
    },
    async me() {
      await ctx.simulate();
      const db = ctx.db();
      const user = db.users.find((u) => u.id === db.currentUserId);
      return user ? copy(user) : null;
    },
  };
}
