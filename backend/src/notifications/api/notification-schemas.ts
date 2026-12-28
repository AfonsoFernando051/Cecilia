import { SETLIST_LEAD_DAYS, SETLIST_REPEAT_HOURS, START_LEAD_MINUTES } from '@missa/domain';
import { z } from 'zod';

const literalOf = <Option extends number | null>(options: readonly Option[]) =>
  z.union(options.map((option) => z.literal(option)));

export const preferencesSchema = z.strictObject({
  setlist: z.strictObject({
    enabled: z.boolean(),
    leadDays: literalOf(SETLIST_LEAD_DAYS),
    repeatHours: literalOf(SETLIST_REPEAT_HOURS),
  }),
  start: z.strictObject({
    enabled: z.boolean(),
    leadMinutes: literalOf(START_LEAD_MINUTES),
  }),
  // Ausente nos apps anteriores à escala.
  roster: z.strictObject({ enabled: z.boolean() }).optional(),
});
export type PreferencesBody = z.infer<typeof preferencesSchema>;

const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;
/** Ponto P-256 não comprimido: 0x04, x e y. */
const UNCOMPRESSED_POINT = 4;

/** Base64url com `bytes` octetos, devolvido sem preenchimento, como o banco guarda. */
const base64urlOf = (bytes: number, check: (decoded: Buffer) => boolean = () => true) =>
  z
    .string()
    .regex(BASE64URL)
    .transform((value, context) => {
      const decoded = Buffer.from(value, 'base64url');
      if (decoded.length === bytes && check(decoded)) return decoded.toString('base64url');
      context.addIssue({ code: 'custom', message: `Expected ${bytes} bytes` });
      return z.NEVER;
    });

/** O token do FCM ou do APNs; os dois cabem com folga em 4 096 caracteres. */
const nativeSubscription = z.strictObject({
  platform: z.enum(['android', 'ios']),
  token: z.string().min(1).max(4096),
});

/**
 * O `PushSubscription.toJSON()` do navegador, sem `expirationTime`. Se o endereço é de um serviço
 * de push conhecido, o caso de uso pergunta ao canal (lista fechada, contra SSRF).
 */
const webSubscription = z.strictObject({
  platform: z.literal('web'),
  endpoint: z.url().max(2048),
  keys: z.strictObject({
    p256dh: base64urlOf(65, (point) => point[0] === UNCOMPRESSED_POINT),
    auth: base64urlOf(16),
  }),
});

export const subscriptionSchema = z.discriminatedUnion('platform', [
  nativeSubscription,
  webSubscription,
]);
export type SubscriptionBody = z.infer<typeof subscriptionSchema>;
