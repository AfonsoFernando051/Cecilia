import { Body, Controller, Header, HttpCode, Inject, Ip, Post, UseFilters } from '@nestjs/common';
import { ACCESS_TOKEN_SECONDS } from './access-tokens';
import { RetryAfterFilter } from './attempt-limiter';
import { loginSchema, refreshSchema, signUpSchema } from './auth-schemas';
import type { LoginBody, RefreshBody, SignUpBody } from './auth-schemas';
import { Public } from './auth-guard';
import { Sessions } from './sessions';
import type { OpenedSession } from './sessions';

const body = ({ user, accessToken, refreshToken }: OpenedSession) => ({
  user,
  accessToken,
  refreshToken,
  expiresIn: ACCESS_TOKEN_SECONDS,
});

/** Sessão do aplicativo: os segredos vão no corpo e o app os guarda no sistema. */
@Controller('auth/token')
@Public(true)
@UseFilters(RetryAfterFilter)
export class TokenAuthController {
  constructor(@Inject(Sessions) private readonly sessions: Sessions) {}

  @Post('signup')
  @Header('Cache-Control', 'no-store')
  async signUp(@Body({ schema: signUpSchema }) input: SignUpBody, @Ip() address: string) {
    return body(await this.sessions.signUp(input, { transport: 'token', address }));
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async signIn(@Body({ schema: loginSchema }) input: LoginBody, @Ip() address: string) {
    return body(await this.sessions.signIn(input, { transport: 'token', address }));
  }

  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async refresh(@Body({ schema: refreshSchema }) { refreshToken }: RefreshBody) {
    return { ...(await this.sessions.refresh(refreshToken)), expiresIn: ACCESS_TOKEN_SECONDS };
  }

  @Post('logout')
  @HttpCode(204)
  signOut(@Body({ schema: refreshSchema }) { refreshToken }: RefreshBody) {
    return this.sessions.signOut(refreshToken);
  }
}
