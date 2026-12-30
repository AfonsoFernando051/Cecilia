/** Interface pública do módulo de avisos por push (ADR-044). */
export { NotificationsModule } from './notifications.module';
export { ReminderDispatch } from './application/reminder-dispatch';
export { RosterNotices } from './application/roster-notices';
export { PostgresAccountNotifications } from './infrastructure/postgres-account-notifications';
export { SignupDigest } from './application/signup-digest';
export { SignupNotices } from './application/signup-notices';
