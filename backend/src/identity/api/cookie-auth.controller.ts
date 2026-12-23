import type { IncomingMessage } from 'node:http';
import {
  Body,
  Controller,
  Header,
  HttpCode,
  Inject,
  Injectable,
  Ip,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ApplicationError } from '../../kernel/application/errors';
import { Sessions } from '../application/sessions';
import type { OpenedSession } from '../application/sessions';
import { Public } from './auth-guard';
import { googleSchema, loginSchema, signUpSchema } from './auth-schemas';
import type { GoogleBody, LoginBody, SignUpBody } from './auth-schemas';
import { readCookie, REFRESH_COOKIE, SessionCookies } from './session-cookies';
import type { CookieResponse } from './session-cookies';

/** Recusa outras origens antes de ler a entrada, também no login e no cadastro. */
@Injectable()
class AllowedOriginOnly implements CanActivate {
  constructor(@Inject(SessionCookies) private readonly cookies: SessionCookies) {}

  canActivate(context: ExecutionContext): boolean {
    this.cookies.requireAllowedOrigin(context.switchToHttp().getRequest<IncomingMessage>());
    return true;
  }
}

/** Sessão da web: os segredos só trafegam em cookies que a página não lê. */
@Controller('auth/cookie')
@Public(true)
@UseGuards(AllowedOriginOnly)
export class CookieAuthController {
  constructor(
    @Inject(Sessions) private readonly sessions: Sessions,
    @Inject(SessionCookies) private readonly cookies: SessionCookies,
  ) {}

  @Post('signup')
  @Header('Cache-Control', 'no-store')
  async signUp(
    @Body({ schema: signUpSchema }) input: SignUpBody,
    @Ip() address: string,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    return this.start(
      request,
      response,
      await this.sessions.signUp(input, { transport: 'cookie', address }),
    );
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async signIn(
    @Body({ schema: loginSchema }) input: LoginBody,
    @Ip() address: string,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    return this.start(
      request,
      response,
      await this.sessions.signIn(input, { transport: 'cookie', address }),
    );
  }

  /** A mesma entrada do app (ADR-012), com a sessão em cookies (ADR-029). */
  @Post('google')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async google(
    @Body({ schema: googleSchema }) { idToken }: GoogleBody,
    @Ip() address: string,
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: CookieResponse,
  ) {
    return this.start(
      request,
      response,
      await this.sessions.signInWithGoogle(idToken, { transport: 'cookie', address }),
    );
  }

  @Post('refresh')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async refresh(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    const secret = readCookie(request, REFRESH_COOKIE);
    const session = secret ? await this.sessions.findBySecret(secret) : null;
    if (!secret || !session) throw this.ended(response);
    const csrfToken = this.cookies.requireCsrf(request, session.csrfHash);
    try {
      this.cookies.write(response, { ...(await this.sessions.refresh(secret)), csrfToken });
    } catch (error) {
      // Um 409 de renovação simultânea mantém os cookies; a sessão encerrada, não.
      if (error instanceof ApplicationError && error.kind === 'unauthenticated') {
        this.cookies.clear(response);
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(204)
  async signOut(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    const secret = readCookie(request, REFRESH_COOKIE);
    const session = secret ? await this.sessions.findBySecret(secret) : null;
    if (secret && session) {
      this.cookies.requireCsrf(request, session.csrfHash);
      await this.sessions.signOut(secret);
    }
    this.cookies.clear(response);
  }

  /**
   * O navegador só guarda uma sessão. A que ele tinha acaba aqui, ou continuaria valendo no
   * servidor, e os avisos dela chegariam a quem acabou de entrar (BR45).
   */
  private async start(
    request: IncomingMessage,
    response: CookieResponse,
    { user, csrfToken, ...secrets }: OpenedSession,
  ) {
    if (!csrfToken) throw new Error('Cookie session without CSRF token');
    const previous = readCookie(request, REFRESH_COOKIE);
    if (previous) await this.sessions.signOut(previous);
    this.cookies.write(response, { ...secrets, csrfToken });
    return { user };
  }

  private ended(response: CookieResponse) {
    this.cookies.clear(response);
    return new UnauthorizedException('session_ended');
  }
}
