import { Metrics, ObservabilityModule } from '../observability';
import { interfaceMessages } from '@missa/i18n';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ACCOUNT_CONTENTS, ACCOUNT_MEMBERSHIPS, SPACE_CONTENTS } from './account-memberships.token';
import { MAILER } from './mailer.token';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import { Database, DatabaseModule } from '../database/database';
import { NestErrorLog } from '../kernel/infrastructure/nest-error-log';
import { AdminController } from './api/admin.controller';
import { AuthGuard } from './api/auth-guard';
import { CookieAuthController } from './api/cookie-auth.controller';
import { MeController } from './api/me.controller';
import { PasswordResetController } from './api/password-reset.controller';
import { SessionCookies } from './api/session-cookies';
import { TokenAuthController } from './api/token-auth.controller';
import { AccountDeletions } from './application/account-deletions';
import { AccountDirectory } from './application/account-directory';
import { AttemptLimiter, DEFAULT_ATTEMPT_LIMITS } from './application/attempt-limiter';
import { Authentication } from './application/authentication';
import { GoogleLinking } from './application/google-linking';
import { PasswordCreation } from './application/password-creation';
import { PasswordResets } from './application/password-resets';
import { PlatformRoles } from './application/platform-roles';
import type { AccountContent, AccountMemberships, SpaceContent, Mailer } from './application/ports';
import { Sessions } from './application/sessions';
import { Argon2Passwords } from './infrastructure/argon2-passwords';
import { JoseAccessTokens } from './infrastructure/jose-access-tokens';
import { JoseGoogleIdentities } from './infrastructure/jose-google-identities';
import { NodeSecrets } from './infrastructure/node-secrets';
import { OutboxMailer } from './infrastructure/outbox-mailer';
import { AccountPurgeSchedule } from './infrastructure/account-purge-schedule';
import { PostgresAccountActivity } from './infrastructure/postgres-account-activity';
import { PostgresAccountDeletions } from './infrastructure/postgres-account-deletions';
import { PostgresAccountNames } from './infrastructure/postgres-account-names';
import { PostgresAccounts } from './infrastructure/postgres-accounts';
import { PostgresAttemptCounter } from './infrastructure/postgres-attempt-counter';
import { PostgresPasswordResets } from './infrastructure/postgres-password-resets';
import { PostgresPlatformRoles } from './infrastructure/postgres-platform-roles';
import { PostgresSessions } from './infrastructure/postgres-sessions';
import { SmtpMailer } from './infrastructure/smtp-mailer';

/** A área de administração fica no mesmo site da redefinição de senha. */
const adminUrlOf = (passwordResetUrl: string) => new URL('/admin', passwordResetUrl).toString();

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [ObservabilityModule, DatabaseModule],
  controllers: [
    MeController,
    TokenAuthController,
    CookieAuthController,
    PasswordResetController,
    AdminController,
  ],
  providers: [
    PostgresAccountNames,
    PostgresAccountDeletions,
    PostgresAccounts,
    PostgresSessions,
    PostgresPasswordResets,
    PostgresPlatformRoles,
    PostgresAttemptCounter,
    JoseAccessTokens,
    JoseGoogleIdentities,
    Argon2Passwords,
    NodeSecrets,
    {
      provide: MAILER,
      inject: [API_CONFIG],
      useFactory: ({ mail, passwordResetUrl }: ApplicationConfig): Mailer =>
        mail.kind === 'smtp'
          ? new SmtpMailer(mail.url, mail.from, interfaceMessages, adminUrlOf(passwordResetUrl))
          : new OutboxMailer(mail.directory, interfaceMessages, adminUrlOf(passwordResetUrl)),
    },
    {
      provide: AccountDeletions,
      inject: [
        PostgresAccountDeletions,
        PostgresPlatformRoles,
        ACCOUNT_MEMBERSHIPS,
        ACCOUNT_CONTENTS,
        SPACE_CONTENTS,
        PostgresSessions,
        PostgresPasswordResets,
        Argon2Passwords,
        AttemptLimiter,
        MAILER,
        Database,
      ],
      useFactory: (
        deletions: PostgresAccountDeletions,
        platformRoles: PostgresPlatformRoles,
        memberships: AccountMemberships,
        accountContents: readonly AccountContent[],
        spaceContents: readonly SpaceContent[],
        sessions: PostgresSessions,
        resets: PostgresPasswordResets,
        passwords: Argon2Passwords,
        attempts: AttemptLimiter,
        mailer: Mailer,
        transactions: Database,
      ) =>
        new AccountDeletions({
          deletions,
          platformRoles,
          memberships,
          accountContents,
          spaceContents,
          sessions,
          resets,
          passwords,
          attempts,
          mailer,
          errors: new NestErrorLog(AccountDeletions.name),
          transactions,
        }),
    },
    {
      provide: AccountPurgeSchedule,
      inject: [AccountDeletions, Metrics],
      useFactory: (deletions: AccountDeletions, metrics: Metrics) =>
        new AccountPurgeSchedule(deletions, metrics),
    },
    {
      provide: PlatformRoles,
      inject: [PostgresPlatformRoles, Database],
      useFactory: (roles: PostgresPlatformRoles, transactions: Database) =>
        new PlatformRoles({ roles, transactions }),
    },
    {
      provide: PostgresAccountActivity,
      inject: [Database, API_CONFIG],
      useFactory: (db: Database, config: ApplicationConfig) =>
        new PostgresAccountActivity(db, config.usageExcludedEmails ?? []),
    },
    {
      provide: AccountDirectory,
      inject: [PostgresAccountNames],
      useFactory: (accounts: PostgresAccountNames) => new AccountDirectory(accounts),
    },
    {
      provide: AttemptLimiter,
      inject: [PostgresAttemptCounter, API_CONFIG],
      useFactory: (counter: PostgresAttemptCounter, config: ApplicationConfig) =>
        new AttemptLimiter(counter, config.attemptLimits ?? DEFAULT_ATTEMPT_LIMITS),
    },
    {
      provide: Authentication,
      inject: [JoseAccessTokens, PostgresSessions],
      useFactory: (tokens: JoseAccessTokens, sessions: PostgresSessions) =>
        new Authentication(tokens, sessions),
    },
    {
      provide: Sessions,
      inject: [
        PostgresAccounts,
        PostgresSessions,
        AccountDeletions,
        JoseAccessTokens,
        Argon2Passwords,
        AttemptLimiter,
        JoseGoogleIdentities,
        NodeSecrets,
        Database,
      ],
      useFactory: (
        accounts: PostgresAccounts,
        sessions: PostgresSessions,
        returns: AccountDeletions,
        tokens: JoseAccessTokens,
        passwords: Argon2Passwords,
        attempts: AttemptLimiter,
        google: JoseGoogleIdentities,
        secrets: NodeSecrets,
        transactions: Database,
      ) =>
        new Sessions({
          accounts,
          sessions,
          returns,
          tokens,
          passwords,
          attempts,
          google,
          secrets,
          transactions,
        }),
    },
    {
      provide: GoogleLinking,
      inject: [
        PostgresAccounts,
        PostgresAccountDeletions,
        Argon2Passwords,
        AttemptLimiter,
        JoseGoogleIdentities,
        Database,
      ],
      useFactory: (
        accounts: PostgresAccounts,
        deletions: PostgresAccountDeletions,
        passwords: Argon2Passwords,
        attempts: AttemptLimiter,
        google: JoseGoogleIdentities,
        transactions: Database,
      ) => new GoogleLinking({ accounts, deletions, passwords, attempts, google, transactions }),
    },
    {
      provide: PasswordCreation,
      inject: [
        PostgresAccounts,
        PostgresAccountDeletions,
        Argon2Passwords,
        AttemptLimiter,
        JoseGoogleIdentities,
        Database,
      ],
      useFactory: (
        accounts: PostgresAccounts,
        deletions: PostgresAccountDeletions,
        passwords: Argon2Passwords,
        attempts: AttemptLimiter,
        google: JoseGoogleIdentities,
        transactions: Database,
      ) => new PasswordCreation({ accounts, deletions, passwords, attempts, google, transactions }),
    },
    {
      provide: PasswordResets,
      inject: [
        PostgresPasswordResets,
        PostgresAccounts,
        PostgresSessions,
        Argon2Passwords,
        AttemptLimiter,
        MAILER,
        NodeSecrets,
        Database,
        API_CONFIG,
      ],
      useFactory: (
        resets: PostgresPasswordResets,
        accounts: PostgresAccounts,
        sessions: PostgresSessions,
        passwords: Argon2Passwords,
        attempts: AttemptLimiter,
        mailer: Mailer,
        secrets: NodeSecrets,
        transactions: Database,
        config: ApplicationConfig,
      ) =>
        new PasswordResets({
          resets,
          accounts,
          sessions,
          passwords,
          attempts,
          mailer,
          secrets,
          transactions,
          errors: new NestErrorLog(PasswordResets.name),
          resetUrl: config.passwordResetUrl,
        }),
    },
    {
      provide: SessionCookies,
      inject: [API_CONFIG, NodeSecrets],
      useFactory: (config: ApplicationConfig, secrets: NodeSecrets) =>
        new SessionCookies(config, secrets),
    },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AccountDirectory, MAILER, PostgresAccountActivity],
})
export class IdentityModule {}
