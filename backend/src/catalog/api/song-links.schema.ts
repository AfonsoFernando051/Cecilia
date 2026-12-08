import { MEDIA_REFERENCE_MAX_LENGTH } from '@missa/domain';
import { z } from 'zod';

const link = z.string().max(MEDIA_REFERENCE_MAX_LENGTH).nullable().default(null);

/** Só a forma; o que cada serviço aceita é regra do domínio. */
export const songLinksSchema = z.strictObject({ youtube: link, spotify: link });
