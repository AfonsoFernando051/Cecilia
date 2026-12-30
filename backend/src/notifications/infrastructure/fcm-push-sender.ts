import type { Messages } from '@missa/i18n';
import { importPKCS8, SignJWT } from 'jose';
import { z } from 'zod';
import type { DeliveryResult, PushNotice } from '../application/ports';
import { pushText } from './push-text';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
/** O token de acesso vale 1 hora; um novo é pedido 5 minutos antes. */
const RENEW_BEFORE_MS = 5 * 60 * 1000;
/** Sem prazo, um Google que não responde prenderia a rodada dos avisos (DEM-103). */
const DEFAULT_TIMEOUT_MS = 10_000;
/** Sem evento, o aviso de contas novas vale por um dia; depois, o resumo já chegou. */
const SIGNUP_TTL_SECONDS = 24 * 60 * 60;
/** O canal que o app cria no Android para os avisos. */
export const REMINDER_CHANNEL = 'reminders';

/** Da chave JSON da conta de serviço do Firebase, só o que o envio usa (ADR-044). */
export interface FcmServiceAccount {
  readonly projectId: string;
  readonly clientEmail: string;
  /** PEM PKCS#8. Segredo: não vai para logs. */
  readonly privateKey: string;
}

type Http = (url: string, init: RequestInit) => Promise<Response>;

export interface FcmPushSenderOptions {
  readonly account: FcmServiceAccount;
  readonly texts: Messages;
  /** Só os testes trocam a rede, o relógio e o prazo. */
  readonly http?: Http;
  readonly now?: () => number;
  readonly timeoutMs?: number;
}

interface AccessToken {
  readonly value: string;
  readonly renewAt: number;
}

const accessTokenReply = z.object({ access_token: z.string().min(1), expires_in: z.number() });
const errorReply = z.object({
  error: z.object({ details: z.array(z.object({ errorCode: z.string().optional() })).optional() }),
});

/** O token não vale mais: o app foi desinstalado ou o aparelho trocou de token. */
function isGone(response: Response, body: unknown): boolean {
  if (response.status === 404) return true;
  const details = errorReply.safeParse(body).data?.error.details ?? [];
  return details.some(({ errorCode }) => errorCode === 'UNREGISTERED');
}

/**
 * Envia ao FCM HTTP v1, direto, sem o SDK do Firebase (ADR-044). O token de acesso do Google vem
 * de uma asserção JWT assinada com a chave da conta de serviço.
 */
export class FcmPushSender {
  private readonly http: Http;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private accessToken: AccessToken | null = null;
  /** Os envios ao mesmo tempo esperam o mesmo pedido, em vez de cada um fazer o seu. */
  private pendingAccessToken: Promise<AccessToken> | null = null;

  constructor(private readonly options: FcmPushSenderOptions) {
    this.http = options.http ?? ((url, init) => fetch(url, init));
    this.now = options.now ?? Date.now;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async send(token: string, notice: PushNotice): Promise<DeliveryResult> {
    try {
      const access = await this.currentAccessToken();
      let response = await this.post(token, notice, access.value);
      if (response.status === 401) {
        // O Google pode revogar um token antes da hora: um novo, uma vez.
        if (this.accessToken === access) this.accessToken = null;
        response = await this.post(token, notice, (await this.currentAccessToken()).value);
      }
      if (response.ok) return 'sent';
      const body: unknown = await response.json().catch(() => null);
      return isGone(response, body) ? 'gone' : 'failed';
    } catch {
      // Rede ou Google fora do ar: o aparelho continua inscrito para o próximo aviso.
      return 'failed';
    }
  }

  private post(token: string, notice: PushNotice, accessToken: string) {
    const { projectId } = this.options.account;
    return this.http(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ message: this.messageOf(token, notice) }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }

  private messageOf(token: string, notice: PushNotice) {
    const { data, ttlSeconds, tag } = this.targetOf(notice);
    return {
      token,
      notification: pushText(notice, this.options.texts),
      data: { ...data, kind: notice.kind },
      android: {
        priority: 'HIGH',
        ttl: `${ttlSeconds}s`,
        notification: { channel_id: REMINDER_CHANNEL, ...(tag && { tag }) },
      },
    };
  }

  /** O que o toque abre, até quando o aviso vale sem rede e qual ele substitui na bandeja. */
  private targetOf(notice: PushNotice) {
    // Cada aviso de contas novas traz outras contas: nenhum substitui o anterior.
    if (notice.kind === 'signup') return { data: {}, ttlSeconds: SIGNUP_TTL_SECONDS };
    const { id: eventId, startsAt } = notice.event;
    const secondsToStart = Math.floor((startsAt.getTime() - this.now()) / 1000);
    return {
      data: { eventId },
      // Sem rede, o aviso espera até o início do evento e então deixa de valer.
      ttlSeconds: Math.max(0, secondsToStart),
      // Um aviso novo do mesmo evento e tipo substitui o anterior na bandeja.
      tag: `${notice.kind}:${eventId}`,
    };
  }

  private currentAccessToken(): Promise<AccessToken> {
    if (this.accessToken && this.now() < this.accessToken.renewAt) {
      return Promise.resolve(this.accessToken);
    }
    this.pendingAccessToken ??= this.requestAccessToken().finally(() => {
      this.pendingAccessToken = null;
    });
    return this.pendingAccessToken;
  }

  private async requestAccessToken(): Promise<AccessToken> {
    const { clientEmail, privateKey } = this.options.account;
    const issuedAt = Math.floor(this.now() / 1000);
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(clientEmail)
      .setAudience(TOKEN_URL)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + 3600)
      .sign(await importPKCS8(privateKey, 'RS256'));
    const response = await this.http(TOKEN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error('Google access token refused');
    const reply = accessTokenReply.safeParse(await response.json());
    if (!reply.success) throw new Error('Unexpected Google access token');
    const { access_token: value, expires_in: expiresIn } = reply.data;
    this.accessToken = { value, renewAt: this.now() + expiresIn * 1000 - RENEW_BEFORE_MS };
    return this.accessToken;
  }
}
