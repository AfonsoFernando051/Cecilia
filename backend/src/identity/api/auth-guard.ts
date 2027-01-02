import type { IncomingMessage, ServerResponse } from 'node:http';
import { canImportSongs, type User } from '@missa/domain';
import {
  createParamDecorator,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Authentication } from '../application/authentication';
import { ACCESS_COOKIE, readCookie, SessionCookies } from './session-cookies';

interface AuthenticatedRequest extends IncomingMessage {
  authenticatedUser?: User;
  authenticatedSessionId?: string;
}

export const Public = Reflector.createDecorator<boolean>();

const bearerToken = (authorization: string | undefined) =>
  /^Bearer +([^\s,]+)$/i.exec(authorization ?? '')?.[1];

const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Exige um token de acesso desta API cuja sessão ainda esteja ativa, no cabeçalho ou no
 * cookie da web. Escrever com o cookie exige também origem permitida e token anti-CSRF.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Authentication) private readonly authentication: Authentication,
    @Inject(SessionCookies) private readonly cookies: SessionCookies,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    if (this.reflector.getAllAndOverride(Public, [context.getHandler(), context.getClass()]))
      return true;
    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const { authorization } = request.headers;
    // O cabeçalho, quando presente, decide sozinho: o cookie é ignorado.
    const byCookie = authorization === undefined;
    const token = byCookie ? readCookie(request, ACCESS_COOKIE) : bearerToken(authorization);
    const session = token ? await this.authentication.authenticate(token) : null;
    if (!session) {
      http.getResponse<ServerResponse>().setHeader('WWW-Authenticate', 'Bearer');
      throw new UnauthorizedException();
    }
    if (byCookie && !READ_METHODS.includes(request.method ?? '')) {
      this.cookies.requireAllowedOrigin(request);
      this.cookies.requireCsrf(request, session.csrfHash);
    }
    request.authenticatedUser = session.user;
    request.authenticatedSessionId = session.sessionId;
    return true;
  }
}

/** Conta verificada pelo `AuthGuard`, que roda antes dos demais. */
function authenticatedUserOf(context: ExecutionContext): User {
  const { authenticatedUser } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!authenticatedUser) throw new UnauthorizedException();
  return authenticatedUser;
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) =>
  authenticatedUserOf(context),
);

/** A sessão do pedido, verificada pelo `AuthGuard`: é a ela que o aparelho se inscreve (ADR-044). */
export const CurrentSession = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { authenticatedSessionId } = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!authenticatedSessionId) throw new UnauthorizedException();
  return authenticatedSessionId;
});

/** Moderação é global e separada dos papéis de ministério (BR02). Recusa antes de ler a entrada. */
@Injectable()
export class ModeratorsOnly implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!authenticatedUserOf(context).isModerator) throw new ForbiddenException();
    return true;
  }
}

/** Só quem administra a plataforma gere os papéis globais (BR24). Recusa antes de ler a entrada. */
@Injectable()
export class AdminsOnly implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!authenticatedUserOf(context).isAdmin) throw new ForbiddenException();
    return true;
  }
}

/** A importação de músicas é de quem modera ou administra (BR87). Recusa antes de ler a entrada. */
@Injectable()
export class SongImportersOnly implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!canImportSongs(authenticatedUserOf(context))) throw new ForbiddenException();
    return true;
  }
}
