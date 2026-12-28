import { interfaceMessages as t } from '@missa/i18n';

export const guides = [
  { path: '/guias/repertorio-para-missa', content: t.guides.repertoire },
  { path: '/guias/ensaio-ministerio-de-musica', content: t.guides.rehearsal },
  { path: '/guias/transpor-cifra', content: t.guides.transpose },
] as const;

export type GuidePath = (typeof guides)[number]['path'];
