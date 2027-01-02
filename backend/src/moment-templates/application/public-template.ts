import type { PublicMomentTemplate } from '@missa/domain';

/** Só o que todos podem ver: nem o autor, nem de qual template a cópia saiu (BR78). */
export const toPublicTemplate = ({
  id,
  type,
  name,
  description,
  moments,
}: PublicMomentTemplate): PublicMomentTemplate => ({ id, type, name, description, moments });
