import { describe, expect, it } from 'vitest';
import { readEnvironment } from '../src/config';
import { generateVapidKeys } from '../src/notifications/infrastructure/vapid-keys';

const signingKey = JSON.stringify({ kty: 'EC', crv: 'P-256', x: 'x', y: 'y', d: 'd' });

const complete = {
  DATABASE_URL: 'postgresql://missa:missa@127.0.0.1:5432/missa',
  AUTH_ISSUER: 'https://api.example.test',
  AUTH_AUDIENCE: 'missa-apps',
  AUTH_SIGNING_KEY: signingKey,
  WEB_ORIGINS: 'https://app.example.test, https://admin.example.test',
  PASSWORD_RESET_URL: 'https://app.example.test/reset-password',
  SMTP_URL: 'smtps://user:secret@smtp.example.test:465',
  MAIL_FROM: 'Cecília <nao-responda@example.test>',
};

const problemWith = (change: Record<string, string | undefined>) => () =>
  readEnvironment({ ...complete, ...change });

describe('readEnvironment', () => {
  it('reads a complete production configuration', () => {
    const config = readEnvironment({ ...complete, NODE_ENV: 'production' });

    expect(config).toMatchObject({
      webOrigins: ['https://app.example.test', 'https://admin.example.test'],
      secureCookies: true,
      mail: { kind: 'smtp', url: complete.SMTP_URL, from: complete.MAIL_FROM },
      signingKey: { crv: 'P-256', d: 'd' },
      port: 3001,
    });
  });

  it.each([
    'AUTH_SIGNING_KEY',
    'WEB_ORIGINS',
    'PASSWORD_RESET_URL',
    'AUTH_ISSUER',
    'AUTH_AUDIENCE',
    'DATABASE_URL',
  ])('names %s when it is missing', (name) => {
    expect(problemWith({ [name]: undefined })).toThrow(name);
  });

  it('refuses a public key as signing key, without echoing the value', () => {
    const publicOnly = JSON.stringify({ kty: 'EC', crv: 'P-256', x: 'x', y: 'segredo-y' });

    expect(problemWith({ AUTH_SIGNING_KEY: publicOnly })).toThrow(/AUTH_SIGNING_KEY/);
    expect(problemWith({ AUTH_SIGNING_KEY: publicOnly })).not.toThrow(/segredo-y/);
  });

  it('requires a way to send e-mail', () => {
    expect(problemWith({ SMTP_URL: undefined, MAIL_FROM: undefined })).toThrow(/SMTP_URL/);
    expect(problemWith({ MAIL_FROM: undefined })).toThrow(/MAIL_FROM/);
  });

  it('refuses an SMTP address with only half of the credentials, without repeating it', () => {
    for (const url of [
      'smtps://conta%40example.test:@smtp.example.test:465',
      'smtps://conta%40example.test@smtp.example.test:465',
      'smtps://:segredo@smtp.example.test:465',
    ]) {
      expect(problemWith({ SMTP_URL: url })).toThrow(/^Invalid backend configuration: SMTP_URL$/);
    }
  });

  it('accepts an SMTP server that asks for no credentials', () => {
    const url = 'smtp://127.0.0.1:1025';
    expect(problemWith({ SMTP_URL: url })().mail).toMatchObject({ kind: 'smtp', url });
  });

  it('accepts a local mail outbox in development only', () => {
    const local = {
      SMTP_URL: undefined,
      MAIL_FROM: undefined,
      MAIL_OUTBOX_DIR: '/tmp/caixa',
    };

    expect(problemWith(local)().mail).toEqual({ kind: 'outbox', directory: '/tmp/caixa' });
    expect(problemWith({ ...local, NODE_ENV: 'production' })).toThrow(/MAIL_OUTBOX_DIR/);
  });

  it('allows plain HTTP only for localhost outside production, without Secure cookies', () => {
    const local = {
      WEB_ORIGINS: 'http://localhost:3000',
      PASSWORD_RESET_URL: 'http://localhost:3000/reset-password',
    };

    expect(problemWith(local)().secureCookies).toBe(false);
    expect(problemWith({ ...local, NODE_ENV: 'production' })).toThrow(/WEB_ORIGINS/);
    expect(problemWith({ WEB_ORIGINS: 'http://app.example.test' })).toThrow(/WEB_ORIGINS/);
  });

  it('offers Google sign-in only when its client ID is configured', () => {
    expect(problemWith({})().google).toBeUndefined();
    expect(problemWith({ GOOGLE_CLIENT_ID: '' })().google).toBeUndefined();
    expect(problemWith({ GOOGLE_CLIENT_ID: 'web.apps.googleusercontent.com' })().google).toEqual({
      clientId: 'web.apps.googleusercontent.com',
    });
  });

  it('reads the header that carries the client address, in lower case, only when set', () => {
    expect(problemWith({})().clientIpHeader).toBeUndefined();
    expect(problemWith({ CLIENT_IP_HEADER: 'Fly-Client-IP' })().clientIpHeader).toBe(
      'fly-client-ip',
    );
  });

  it('refuses a client address header that is not a header name', () => {
    expect(problemWith({ CLIENT_IP_HEADER: 'x forwarded for:' })).toThrow(/CLIENT_IP_HEADER/);
  });

  it('refuses a client ID that is not one of Google', () => {
    expect(problemWith({ GOOGLE_CLIENT_ID: 'GOCSPX-um-segredo' })).toThrow(/GOOGLE_CLIENT_ID/);
    expect(problemWith({ GOOGLE_CLIENT_ID: 'GOCSPX-um-segredo' })).not.toThrow(/um-segredo/);
  });

  it('refuses an origin with a path', () => {
    expect(problemWith({ WEB_ORIGINS: 'https://app.example.test/app' })).toThrow(/WEB_ORIGINS/);
  });

  describe('link search keys (ADR-032)', () => {
    it('leaves the search unavailable when no key is configured', () => {
      expect(problemWith({})().linkSearch).toEqual({});
      expect(problemWith({ YOUTUBE_API_KEY: '' })().linkSearch).toEqual({});
    });

    it('reads the YouTube key and the Spotify pair independently', () => {
      expect(problemWith({ YOUTUBE_API_KEY: 'yt-key' })().linkSearch).toEqual({
        youtubeApiKey: 'yt-key',
      });
      expect(
        problemWith({ SPOTIFY_CLIENT_ID: 'id', SPOTIFY_CLIENT_SECRET: 'secret' })().linkSearch,
      ).toEqual({ spotify: { clientId: 'id', clientSecret: 'secret' } });
    });

    it('refuses half of the Spotify pair, naming only the variable', () => {
      expect(problemWith({ SPOTIFY_CLIENT_ID: 'id' })).toThrow(/SPOTIFY_CLIENT_SECRET/);
      expect(problemWith({ SPOTIFY_CLIENT_SECRET: 'secret' })).toThrow(/SPOTIFY_CLIENT_ID/);
      expect(problemWith({ SPOTIFY_CLIENT_ID: 'distinctive-id-value' })).not.toThrow(
        /distinctive-id-value/,
      );
    });
  });

  describe('push reminders (ADR-044)', () => {
    const serviceAccount = {
      type: 'service_account',
      project_id: 'cecilia-teste',
      private_key_id: 'chave-1',
      private_key: '-----BEGIN PRIVATE KEY-----\nsegredo-da-chave\n-----END PRIVATE KEY-----\n',
      client_email: 'push@cecilia-teste.iam.gserviceaccount.com',
      token_uri: 'https://oauth2.googleapis.com/token',
    };

    it('turns every channel off when no push service is configured', () => {
      expect(problemWith({})().push).toEqual({});
    });

    it('reads the Firebase service account from its JSON key', () => {
      const config = problemWith({ FCM_SERVICE_ACCOUNT: JSON.stringify(serviceAccount) })();

      expect(config.push).toEqual({
        fcm: {
          projectId: 'cecilia-teste',
          clientEmail: 'push@cecilia-teste.iam.gserviceaccount.com',
          privateKey: serviceAccount.private_key,
        },
      });
    });

    it.each([
      ['text that is not JSON', 'segredo-da-chave'],
      ['a key of another kind', JSON.stringify({ ...serviceAccount, type: 'authorized_user' })],
      ['a key without the private part', JSON.stringify({ ...serviceAccount, private_key: '' })],
    ])('refuses %s, naming only the variable', (_case, value) => {
      expect(problemWith({ FCM_SERVICE_ACCOUNT: value })).toThrow(/FCM_SERVICE_ACCOUNT/);
      expect(problemWith({ FCM_SERVICE_ACCOUNT: value })).not.toThrow(/segredo-da-chave/);
    });

    describe('Web Push', () => {
      const vapid = generateVapidKeys();
      const webPush = {
        WEB_PUSH_PUBLIC_KEY: vapid.publicKey,
        WEB_PUSH_PRIVATE_KEY: vapid.privateKey,
        WEB_PUSH_SUBJECT: 'mailto:avisos@cecilia.test',
      };

      it('reads the VAPID pair and the contact of the server', () => {
        expect(problemWith(webPush)().push).toEqual({
          webPush: {
            publicKey: vapid.publicKey,
            privateKey: vapid.privateKey,
            subject: 'mailto:avisos@cecilia.test',
          },
        });
      });

      it('keeps the web channel off without the three variables, next to the Android one', () => {
        const config = problemWith({ FCM_SERVICE_ACCOUNT: JSON.stringify(serviceAccount) })();

        expect(config.push).not.toHaveProperty('webPush');
      });

      it('accepts a contact page over HTTPS and padded base64url keys', () => {
        const config = problemWith({
          ...webPush,
          WEB_PUSH_PUBLIC_KEY: `${vapid.publicKey}=`,
          WEB_PUSH_SUBJECT: 'https://cecilia.test/contato',
        })();

        expect(config.push?.webPush).toMatchObject({
          publicKey: vapid.publicKey,
          subject: 'https://cecilia.test/contato',
        });
      });

      it.each(['WEB_PUSH_PUBLIC_KEY', 'WEB_PUSH_PRIVATE_KEY', 'WEB_PUSH_SUBJECT'] as const)(
        'refuses the pair without %s, naming it',
        (name) => {
          expect(problemWith({ ...webPush, [name]: undefined })).toThrow(new RegExp(name));
        },
      );

      it.each([
        ['a public key that is not a P-256 point', { WEB_PUSH_PUBLIC_KEY: 'AAAA' }],
        ['a private key of another size', { WEB_PUSH_PRIVATE_KEY: 'AAAA' }],
        ['a contact that is not mailto: or https:', { WEB_PUSH_SUBJECT: 'avisos@cecilia.test' }],
        ['a contact over plain HTTP', { WEB_PUSH_SUBJECT: 'http://cecilia.test/contato' }],
      ])('refuses %s', (_case, change) => {
        expect(problemWith({ ...webPush, ...change })).toThrow(/WEB_PUSH_/);
      });

      it('refuses keys of two different pairs, without showing them', () => {
        const other = generateVapidKeys();
        const mixed = problemWith({ ...webPush, WEB_PUSH_PUBLIC_KEY: other.publicKey });

        expect(mixed).toThrow(/WEB_PUSH_PRIVATE_KEY/);
        expect(mixed).not.toThrow(new RegExp(vapid.privateKey));
        expect(mixed).not.toThrow(new RegExp(other.publicKey));
      });
    });
  });
});

describe('accounts left out of the usage report', () => {
  it('reads the e-mails, in lower case', () => {
    const config = readEnvironment({
      ...complete,
      USAGE_EXCLUDED_EMAILS: 'Teste@Exemplo.test, outra@exemplo.test',
    });

    expect(config.usageExcludedEmails).toEqual(['teste@exemplo.test', 'outra@exemplo.test']);
  });

  it('refuses what is not an e-mail, without echoing it', () => {
    expect(problemWith({ USAGE_EXCLUDED_EMAILS: 'fulano' })).toThrow('USAGE_EXCLUDED_EMAILS');
    expect(problemWith({ USAGE_EXCLUDED_EMAILS: 'fulano' })).not.toThrow(/fulano/);
  });
});
