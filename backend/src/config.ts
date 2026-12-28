import type { webcrypto } from 'node:crypto';
import { Global, Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { z } from 'zod';
// Direto do arquivo, não do `index.ts` do módulo: o módulo importa esta configuração (ADR-018).
import type { AttemptLimits } from './identity/application/attempt-limiter';
import {
  base64urlBytes,
  isVapidSubject,
  vapidPublicKeyOf,
} from './notifications/infrastructure/vapid-keys';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** HTTPS, ou HTTP somente na própria máquina. Sem credenciais, consulta ou fragmento. */
function isSafeUrl(value: string): boolean {
  const url = new URL(value);
  const local = LOCAL_HOSTS.includes(url.hostname);
  return (
    (url.protocol === 'https:' || (local && url.protocol === 'http:')) &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash
  );
}

const safeUrl = z.url().refine(isSafeUrl);

/**
 * Usuário e senha juntos, ou nenhum dos dois. Só com o usuário a API subiria, mas o servidor de
 * e-mail recusaria todo envio, e isso só apareceria para quem pedisse o link de redefinição.
 */
function hasWholeCredentials(value: string): boolean {
  const { username, password } = new URL(value);
  return Boolean(username) === Boolean(password);
}

const webOrigins = z
  .string()
  .transform((list) => list.split(',').map((origin) => origin.trim()))
  .pipe(z.array(safeUrl.refine((value) => new URL(value).origin === value)).min(1));

const emails = z
  .string()
  .transform((list) => list.split(',').map((email) => email.trim().toLowerCase()))
  .pipe(z.array(z.email()).min(1));

const privateKeyShape = z.object({
  kty: z.literal('EC'),
  crv: z.literal('P-256'),
  x: z.string().min(1),
  y: z.string().min(1),
  d: z.string().min(1),
});

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/** JWK privada ES256 em uma linha, gerada por `pnpm --filter @missa/backend auth:keygen`. */
const signingKey = z.string().transform(parseJson).pipe(privateKeyShape);

/** A chave JSON da conta de serviço do Firebase, como o console a entrega (ADR-044). */
const fcmServiceAccount = z
  .string()
  .transform(parseJson)
  .pipe(
    z.object({
      type: z.literal('service_account'),
      project_id: z.string().trim().min(1),
      client_email: z.email(),
      private_key: z.string().includes('PRIVATE KEY'),
    }),
  );

const environmentSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  AUTH_ISSUER: safeUrl,
  AUTH_AUDIENCE: z.string().trim().min(1),
  AUTH_SIGNING_KEY: signingKey,
  WEB_ORIGINS: webOrigins,
  PASSWORD_RESET_URL: safeUrl,
  SMTP_URL: z
    .url({ protocol: /^smtps?$/ })
    .refine(hasWholeCredentials)
    .optional(),
  MAIL_FROM: z.string().trim().min(1).optional(),
  MAIL_OUTBOX_DIR: z.string().trim().min(1).optional(),
  TRUSTED_PROXIES: z.string().trim().min(1).optional(),
  CLIENT_IP_HEADER: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  // Client ID do tipo "Web" do Google; não é segredo. Um client secret colado aqui é recusado.
  GOOGLE_CLIENT_ID: z.string().trim().endsWith('.apps.googleusercontent.com').optional(),
  // Chaves das APIs do YouTube e do Spotify para o preenchimento de links (ADR-032).
  YOUTUBE_API_KEY: z.string().trim().min(1).optional(),
  SPOTIFY_CLIENT_ID: z.string().trim().min(1).optional(),
  SPOTIFY_CLIENT_SECRET: z.string().trim().min(1).optional(),
  // Segredo: o envio dos avisos ao FCM. Sem ele, o Android não recebe avisos.
  FCM_SERVICE_ACCOUNT: fcmServiceAccount.optional(),
  // O par VAPID do Web Push (`push:keygen`) e o contato do servidor. Sem os três, o navegador não
  // recebe avisos; a chave privada é segredo.
  WEB_PUSH_PUBLIC_KEY: z.string().trim().min(1).optional(),
  WEB_PUSH_PRIVATE_KEY: z.string().trim().min(1).optional(),
  WEB_PUSH_SUBJECT: z.string().trim().min(1).optional(),
  // Contas de teste, que não contam como uso (BR57). Quem administra ou modera já fica fora.
  USAGE_EXCLUDED_EMAILS: emails.optional(),
  NODE_ENV: z.string().optional(),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
});

export type MailSettings =
  | { readonly kind: 'smtp'; readonly url: string; readonly from: string }
  | { readonly kind: 'outbox'; readonly directory: string };

export interface GoogleSignInSettings {
  /** Audiência esperada nos tokens de identidade. */
  readonly clientId: string;
  /** Só os testes trocam o endereço das chaves; não há variável de ambiente. */
  readonly jwksUrl?: string;
}

/** Chaves das APIs de busca; um serviço sem chave fica indisponível (ADR-032). */
export interface LinkSearchSettings {
  readonly youtubeApiKey?: string;
  readonly spotify?: { readonly clientId: string; readonly clientSecret: string };
}

/** O Web Push: o par VAPID, em base64url sem preenchimento, e o contato do servidor. */
export interface WebPushSettings {
  /** Ponto P-256 não comprimido, 65 octetos; o navegador o recebe para se inscrever. */
  readonly publicKey: string;
  /** Escalar P-256, 32 octetos. Segredo. */
  readonly privateKey: string;
  /** `mailto:` ou `https:`, para o serviço de push falar com quem envia. */
  readonly subject: string;
  /**
   * Só os testes trocam os serviços de push aceitos por um servidor local, como `jwksUrl` do
   * Google; não há variável de ambiente que afrouxe a lista.
   */
  readonly serviceOrigins?: readonly string[];
}

/** Os serviços de push configurados; o canal sem configuração fica desligado (ADR-044). */
export interface PushSettings {
  readonly fcm?: {
    readonly projectId: string;
    readonly clientEmail: string;
    /** PEM PKCS#8. Segredo. */
    readonly privateKey: string;
  };
  readonly webPush?: WebPushSettings;
}

export interface ApplicationConfig {
  readonly databaseUrl: string;
  readonly authIssuer: string;
  readonly authAudience: string;
  readonly signingKey: webcrypto.JsonWebKey;
  /** Origens da web autorizadas a usar sessão por cookie. */
  readonly webOrigins: readonly string[];
  readonly secureCookies: boolean;
  readonly passwordResetUrl: string;
  readonly mail: MailSettings;
  /** Valor de `trust proxy` do Express; sem ele, o IP é o da conexão. */
  readonly trustedProxies?: string;
  /** Cabeçalho da plataforma com o IP do cliente (ADR-024); prevalece sobre o da conexão. */
  readonly clientIpHeader?: string;
  /** Sem chaves, o preenchimento de links responde indisponível. */
  readonly linkSearch?: LinkSearchSettings;
  /** Ausente: a entrada com Google responde indisponível. */
  readonly google?: GoogleSignInSettings;
  /** Ausente nos testes que não tratam dos avisos: nenhum canal ligado. */
  readonly push?: PushSettings;
  /** E-mails, em minúsculas, das contas de teste que não contam como uso (BR57). */
  readonly usageExcludedEmails?: readonly string[];
  /** Limites das rotas de autenticação. Só os testes sobrescrevem; não há variável de ambiente. */
  readonly attemptLimits?: AttemptLimits | undefined;
}

/** Mensagem só com os nomes das variáveis: os valores podem ser segredos. */
const invalid = (names: readonly string[]) =>
  new Error(`Invalid backend configuration: ${[...new Set(names)].join(', ')}`);

type Environment = z.infer<typeof environmentSchema>;

function linkSearchSettings(env: Environment): LinkSearchSettings {
  const { SPOTIFY_CLIENT_ID: clientId, SPOTIFY_CLIENT_SECRET: clientSecret } = env;
  // Sem o par completo o Spotify não autentica: melhor recusar a subir do que ficar mudo.
  if (clientId && !clientSecret) throw invalid(['SPOTIFY_CLIENT_SECRET']);
  if (clientSecret && !clientId) throw invalid(['SPOTIFY_CLIENT_ID']);
  return {
    ...(env.YOUTUBE_API_KEY ? { youtubeApiKey: env.YOUTUBE_API_KEY } : {}),
    ...(clientId && clientSecret ? { spotify: { clientId, clientSecret } } : {}),
  };
}

const WEB_PUSH_VARIABLES = [
  'WEB_PUSH_PUBLIC_KEY',
  'WEB_PUSH_PRIVATE_KEY',
  'WEB_PUSH_SUBJECT',
] as const;

/** Os três juntos, com um par coerente; sem nenhum, o navegador fica sem avisos. */
function webPushSettings(env: Environment): WebPushSettings | undefined {
  const missing = WEB_PUSH_VARIABLES.filter((name) => !env[name]);
  if (missing.length === WEB_PUSH_VARIABLES.length) return undefined;
  if (missing.length > 0) throw invalid(missing);
  const publicKey = base64urlBytes(env.WEB_PUSH_PUBLIC_KEY ?? '', 65);
  if (publicKey?.[0] !== 4) throw invalid(['WEB_PUSH_PUBLIC_KEY']);
  const privateKey = env.WEB_PUSH_PRIVATE_KEY ?? '';
  const derived = vapidPublicKeyOf(privateKey);
  if (!derived) throw invalid(['WEB_PUSH_PRIVATE_KEY']);
  // Uma chave de outro par assinaria tokens que nenhum navegador inscrito aceita.
  if (derived !== publicKey.toString('base64url')) {
    throw invalid(['WEB_PUSH_PRIVATE_KEY', 'WEB_PUSH_PUBLIC_KEY']);
  }
  const subject = env.WEB_PUSH_SUBJECT ?? '';
  if (!isVapidSubject(subject)) throw invalid(['WEB_PUSH_SUBJECT']);
  return {
    publicKey: derived,
    privateKey: Buffer.from(privateKey, 'base64url').toString('base64url'),
    subject,
  };
}

function pushSettings(env: Environment): PushSettings {
  const { FCM_SERVICE_ACCOUNT: account } = env;
  const webPush = webPushSettings(env);
  return {
    ...(account && {
      fcm: {
        projectId: account.project_id,
        clientEmail: account.client_email,
        privateKey: account.private_key,
      },
    }),
    ...(webPush && { webPush }),
  };
}

function mailSettings(env: Environment, production: boolean): MailSettings {
  if (env.SMTP_URL) {
    if (!env.MAIL_FROM) throw invalid(['MAIL_FROM']);
    return { kind: 'smtp', url: env.SMTP_URL, from: env.MAIL_FROM };
  }
  if (!env.MAIL_OUTBOX_DIR) throw invalid(['SMTP_URL']);
  // A caixa local grava links de redefinição em disco: só para desenvolvimento.
  if (production) throw invalid(['MAIL_OUTBOX_DIR']);
  return { kind: 'outbox', directory: env.MAIL_OUTBOX_DIR };
}

export function readEnvironment(environment: NodeJS.ProcessEnv) {
  // `NOME=` em um arquivo .env conta como ausente.
  const present = Object.fromEntries(Object.entries(environment).filter(([, value]) => value));
  const parsed = environmentSchema.safeParse(present);
  if (!parsed.success) throw invalid(parsed.error.issues.map((issue) => String(issue.path[0])));
  const env = parsed.data;

  const production = env.NODE_ENV === 'production';
  const secureCookies = env.WEB_ORIGINS.every((origin) => origin.startsWith('https:'));
  if (production && !secureCookies) throw invalid(['WEB_ORIGINS']);
  if (production && !env.PASSWORD_RESET_URL.startsWith('https:')) {
    throw invalid(['PASSWORD_RESET_URL']);
  }

  return {
    host: env.HOST,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    authIssuer: env.AUTH_ISSUER,
    authAudience: env.AUTH_AUDIENCE,
    signingKey: env.AUTH_SIGNING_KEY,
    webOrigins: env.WEB_ORIGINS,
    secureCookies,
    passwordResetUrl: env.PASSWORD_RESET_URL,
    mail: mailSettings(env, production),
    linkSearch: linkSearchSettings(env),
    push: pushSettings(env),
    ...(env.USAGE_EXCLUDED_EMAILS ? { usageExcludedEmails: env.USAGE_EXCLUDED_EMAILS } : {}),
    ...(env.GOOGLE_CLIENT_ID ? { google: { clientId: env.GOOGLE_CLIENT_ID } } : {}),
    ...(env.TRUSTED_PROXIES ? { trustedProxies: env.TRUSTED_PROXIES } : {}),
    ...(env.CLIENT_IP_HEADER ? { clientIpHeader: env.CLIENT_IP_HEADER } : {}),
  };
}

export const API_CONFIG = Symbol('API_CONFIG');

@Global()
@Module({})
export class RuntimeConfigModule {
  static register(config: ApplicationConfig): DynamicModule {
    return {
      module: RuntimeConfigModule,
      providers: [{ provide: API_CONFIG, useValue: config }],
      exports: [API_CONFIG],
    };
  }
}
