import { SHEET_KINDS } from '@missa/domain';
import { z } from 'zod';

/** De qual música esta é versão, e o que ela traz (BR58). */
export const versionChoiceSchema = z.strictObject({
  songId: z.uuid(),
  kind: z.enum(SHEET_KINDS),
});
