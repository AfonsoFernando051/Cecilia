import { Global, Module } from '@nestjs/common';
import type { DynamicModule } from '@nestjs/common';
import { z } from 'zod';

const oidcUrl = z.url().refine((value) => {
  const url = new URL(value);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return (
    (url.protocol === 'https:' || (local && url.protocol === 'http:')) &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash
  );
});

const environmentSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  AUTH_ISSUER: oidcUrl,
  AUTH_AUDIENCE: z.string().trim().min(1),
  AUTH_JWKS_URL: oidcUrl,
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
});

export interface ApplicationConfig {
  readonly databaseUrl: string;
  readonly authIssuer: string;
  readonly authAudience: string;
  readonly jwksUrl: string;
}

export function readEnvironment(environment: NodeJS.ProcessEnv) {
  const parsed = environmentSchema.safeParse(environment);
  if (!parsed.success) {
    const names = parsed.error.issues.map((issue) => issue.path[0]).join(', ');
    throw new Error(`Invalid backend configuration: ${names}`);
  }
  const env = parsed.data;
  return {
    host: env.HOST,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    authIssuer: env.AUTH_ISSUER,
    authAudience: env.AUTH_AUDIENCE,
    jwksUrl: env.AUTH_JWKS_URL,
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
