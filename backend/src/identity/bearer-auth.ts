import type { IncomingMessage, ServerResponse } from 'node:http';
import type { User } from '@missa/domain';
import {
  createParamDecorator,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createRemoteJWKSet, errors, jwtVerify } from 'jose';
import type { JWTPayload } from 'jose';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import { Accounts } from './accounts';
import type { VerifiedIdentity } from './accounts';

interface AuthenticatedRequest extends IncomingMessage {
  authenticatedUser?: User;
}

export const Public = Reflector.createDecorator<boolean>();

@Injectable()
export class BearerAuthGuard implements CanActivate {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    @Inject(API_CONFIG) private readonly config: ApplicationConfig,
    @Inject(Accounts) private readonly accounts: Accounts,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {
    this.jwks = createRemoteJWKSet(new URL(config.jwksUrl));
  }

  async canActivate(context: ExecutionContext) {
    if (this.reflector.getAllAndOverride(Public, [context.getHandler(), context.getClass()]))
      return true;
    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    try {
      const identity = await this.verify(request.headers.authorization);
      request.authenticatedUser = await this.accounts.findOrCreate(identity);
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        http.getResponse<ServerResponse>().setHeader('WWW-Authenticate', 'Bearer');
      }
      throw error;
    }
  }

  private async verify(authorization: string | undefined): Promise<VerifiedIdentity> {
    const token = /^Bearer +([^\s,]+)$/i.exec(authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedException();

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, this.jwks, {
        issuer: this.config.authIssuer,
        audience: this.config.authAudience,
        algorithms: ['ES256', 'RS256'],
        requiredClaims: ['sub', 'exp'],
      }));
    } catch (error) {
      if (
        !(error instanceof errors.JOSEError) ||
        error instanceof errors.JWKSTimeout ||
        error instanceof errors.JWKSInvalid ||
        error.code === 'ERR_JOSE_GENERIC'
      ) {
        throw new ServiceUnavailableException('Identity provider unavailable');
      }
      throw new UnauthorizedException();
    }

    const email = nonBlank(payload.email);
    const subject = nonBlank(payload.sub);
    if (!email || !subject) throw new UnauthorizedException();
    const metadata = payload.user_metadata;
    const displayName =
      metadata && typeof metadata === 'object' && 'display_name' in metadata
        ? nonBlank(metadata.display_name)
        : undefined;
    return {
      issuer: this.config.authIssuer,
      subject,
      email,
      displayName: displayName ?? (email.split('@')[0] || email),
    };
  }
}

function nonBlank(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

/** Conta verificada pelo `BearerAuthGuard`, que roda antes dos demais. */
function authenticatedUserOf(context: ExecutionContext): User {
  const { authenticatedUser } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!authenticatedUser) throw new UnauthorizedException();
  return authenticatedUser;
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  authenticatedUserOf(context),
);

/** Moderação é global e separada dos papéis de ministério (BR02). Recusa antes de ler a entrada. */
@Injectable()
export class ModeratorsOnly implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!authenticatedUserOf(context).isModerator) throw new ForbiddenException();
    return true;
  }
}
