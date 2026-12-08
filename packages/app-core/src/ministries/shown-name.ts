import type { Ministry } from '@missa/domain';
import type { Messages } from '@missa/i18n';

/**
 * O espaço pessoal tem o nome que o idioma da interface dá a ele, e não o que o servidor
 * gravou ao criá-lo (ADR-028).
 */
export const withShownName = (ministry: Ministry, t: Messages): Ministry =>
  ministry.kind === 'personal' ? { ...ministry, name: t.ministries.personalSpace } : ministry;
