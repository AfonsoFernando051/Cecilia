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
});
export type PreferencesBody = z.infer<typeof preferencesSchema>;

/** O token do FCM ou do APNs; os dois cabem com folga em 4 096 caracteres. */
export const subscriptionSchema = z.strictObject({
  platform: z.enum(['android', 'ios']),
  token: z.string().min(1).max(4096),
});
export type SubscriptionBody = z.infer<typeof subscriptionSchema>;
