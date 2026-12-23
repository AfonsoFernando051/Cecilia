import { createPrivateKey } from 'node:crypto';
import { readEnvironment } from '../src/config';

try {
  const config = readEnvironment({ ...process.env, NODE_ENV: 'production' });
  createPrivateKey({ key: config.signingKey, format: 'jwk' });
  if (
    !config.webOrigins.includes(new URL(config.passwordResetUrl).origin) ||
    !config.authIssuer.startsWith('https:') ||
    process.env.MAIL_OUTBOX_DIR
  ) {
    process.exitCode = 1;
  }
} catch {
  process.exitCode = 1;
}
