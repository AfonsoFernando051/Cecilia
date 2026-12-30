import { createHash } from 'node:crypto';
import type { Messages } from '@missa/i18n';
import { importJWK, SignJWT, type CryptoKey } from 'jose';
import type {
  DeliveryResult,
  PushNotice,
  ReminderNotice,
  WebPushAddress,
} from '../application/ports';
import { pushText } from './push-text';
import { base64urlBytes } from './vapid-keys';
import { encryptPushMessage, isReceiverKey } from './web-push-encryption';
import type { WebPushServices } from './web-push-services';

type Http = (url: string, init: RequestInit) => Promise<Response>;

const HOUR_MS = 60 * 60 * 1000;
/** O JWT do VAPID vale 12 horas, abaixo do limite de 24 (RFC 8292), e é trocado 1 hora antes. */
const TOKEN_LIFETIME_MS = 12 * HOUR_MS;
const RENEW_BEFORE_MS = HOUR_MS;
/** Sem evento, o aviso de contas novas vale por um dia; depois, o resumo já chegou. */
const SIGNUP_TTL_SECONDS = 24 * 60 * 60;
const DEFAULT_TIMEOUT_MS = 10_000;
/** O `Topic` tem até 32 caracteres do alfabeto base64url (RFC 8030). */
const TOPIC_LENGTH = 32;
const RECEIVER_KEY_BYTES = 65;
const AUTH_BYTES = 16;

/** O par VAPID do servidor, em base64url, e o contato que os serviços de push veem. */
export interface VapidSettings {
  readonly publicKey: string;
  /** Segredo: não vai para logs. */
  readonly privateKey: string;
  /** `mailto:` ou `https:`, para o serviço de push falar com quem envia. */
  readonly subject: string;
}

export interface WebPushSenderOptions {
  readonly vapid: VapidSettings;
  readonly texts: Messages;
  /** A lista fechada de serviços de push; só os testes trocam a de produção. */
  readonly services: WebPushServices;
  /** Só os testes trocam a rede, o relógio e o prazo. */
  readonly http?: Http;
  readonly now?: () => number;
  readonly timeoutMs?: number;
  /** Recusas do serviço de push, só com o status: nunca o endereço, as chaves ou o texto. */
  readonly log?: (message: string) => void;
}

interface VapidToken {
  readonly header: string;
  readonly renewAt: number;
}

/** O que o service worker recebe: mostra o título e o corpo e, no toque, abre o evento ou as contas. */
interface PushPayload {
  readonly title: string;
  readonly body: string;
  /** Ausente no aviso de contas novas. */
  readonly eventId?: string;
  readonly kind: PushNotice['kind'];
}

/** Um aviso novo do mesmo evento e tipo substitui o pendente; o serviço não vê qual é o evento. */
const topicOf = ({ kind, event }: ReminderNotice) =>
  createHash('sha256').update(`${kind}:${event.id}`).digest('base64url').slice(0, TOPIC_LENGTH);

/**
 * Envia ao serviço de push do navegador (Web Push, RFC 8030), direto, sem biblioteca: o conteúdo
 * cifrado para a inscrição (RFC 8291) e o servidor identificado pelo VAPID (RFC 8292), com o
 * `node:crypto` e o `jose` (ADR-044).
 */
export class WebPushSender {
  readonly publicKey: string;
  private readonly http: Http;
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly tokens = new Map<string, VapidToken>();
  private signingKey: Promise<CryptoKey | Uint8Array> | null = null;

  constructor(private readonly options: WebPushSenderOptions) {
    this.publicKey = options.vapid.publicKey;
    this.http = options.http ?? ((url, init) => fetch(url, init));
    this.now = options.now ?? Date.now;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /** Um serviço de push conhecido e chaves que cifram: o resto nunca recebe um POST. */
  accepts({ endpoint, keys }: WebPushAddress): boolean {
    const p256dh = base64urlBytes(keys.p256dh, RECEIVER_KEY_BYTES);
    return (
      this.options.services.allows(endpoint) &&
      p256dh !== null &&
      isReceiverKey(p256dh) &&
      base64urlBytes(keys.auth, AUTH_BYTES) !== null
    );
  }

  async send(subscription: WebPushAddress, notice: PushNotice): Promise<DeliveryResult> {
    // Uma inscrição que a lista não aceita mais nunca será entregue: é apagada.
    if (!this.options.services.allows(subscription.endpoint)) return 'gone';
    try {
      const response = await this.post(subscription, notice);
      // O corpo não interessa; descartá-lo libera a conexão.
      await response.body?.cancel().catch(() => undefined);
      if (response.ok) return 'sent';
      if (response.status === 404 || response.status === 410) return 'gone';
      this.options.log?.(`Web push refused with status ${response.status}`);
      return 'failed';
    } catch {
      // Rede, prazo ou chave da inscrição: ela continua para o próximo aviso.
      return 'failed';
    }
  }

  private async post({ endpoint, keys }: WebPushAddress, notice: PushNotice) {
    const receiver = {
      p256dh: Buffer.from(keys.p256dh, 'base64url'),
      auth: Buffer.from(keys.auth, 'base64url'),
    };
    const body = encryptPushMessage(Buffer.from(JSON.stringify(this.payloadOf(notice))), receiver);
    return this.http(endpoint, {
      method: 'POST',
      headers: {
        authorization: await this.authorization(new URL(endpoint).origin),
        'content-type': 'application/octet-stream',
        'content-encoding': 'aes128gcm',
        ttl: String(this.ttlSecondsOf(notice)),
        urgency: notice.kind === 'start' ? 'high' : 'normal',
        // Cada aviso de contas novas traz outras contas: nenhum substitui o pendente.
        ...(notice.kind !== 'signup' && { topic: topicOf(notice) }),
      },
      body: new Uint8Array(body),
      // Um redirecionamento levaria o POST para fora da lista de serviços conhecidos.
      redirect: 'manual',
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }

  private ttlSecondsOf(notice: PushNotice): number {
    if (notice.kind === 'signup') return SIGNUP_TTL_SECONDS;
    // Sem rede, o aviso espera até o início do evento e então deixa de valer.
    return Math.max(0, Math.floor((notice.event.startsAt.getTime() - this.now()) / 1000));
  }

  private payloadOf(notice: PushNotice): PushPayload {
    const { title, body } = pushText(notice, this.options.texts);
    if (notice.kind === 'signup') return { title, body, kind: notice.kind };
    return { title, body, eventId: notice.event.id, kind: notice.kind };
  }

  /** `vapid t=<JWT>, k=<chave pública>`, um JWT por serviço de push, reaproveitado. */
  private async authorization(audience: string): Promise<string> {
    const cached = this.tokens.get(audience);
    if (cached && this.now() < cached.renewAt) return cached.header;
    const issuedAt = this.now();
    const token = await new SignJWT({})
      .setProtectedHeader({ typ: 'JWT', alg: 'ES256' })
      .setAudience(audience)
      .setSubject(this.options.vapid.subject)
      .setExpirationTime(Math.floor((issuedAt + TOKEN_LIFETIME_MS) / 1000))
      .sign(await this.key());
    const header = `vapid t=${token}, k=${this.publicKey}`;
    this.tokens.set(audience, { header, renewAt: issuedAt + TOKEN_LIFETIME_MS - RENEW_BEFORE_MS });
    return header;
  }

  private key() {
    if (!this.signingKey) {
      const { publicKey, privateKey } = this.options.vapid;
      const point = Buffer.from(publicKey, 'base64url');
      this.signingKey = importJWK(
        {
          kty: 'EC',
          crv: 'P-256',
          x: point.subarray(1, 33).toString('base64url'),
          y: point.subarray(33).toString('base64url'),
          d: privateKey,
        },
        'ES256',
      );
    }
    return this.signingKey;
  }
}
