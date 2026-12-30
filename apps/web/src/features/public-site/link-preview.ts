import { interfaceMessages as t } from '@missa/i18n';
import type { GuidePath } from './guides';
import { siteOrigin } from './site-origin';

export const sitePreview = {
  type: 'website',
  siteName: t.common.appName,
  locale: 'pt_BR',
} as const;

// Só os caminhos públicos entram no cartão, sem códigos de acesso ou parâmetros da visita.
export function linkPreview(
  path:
    | GuidePath
    | '/transpositor'
    | '/capotraste'
    | '/'
    | '/about'
    | '/invite'
    | '/event-invite'
    | '/shared-setlist'
    | '/manual'
    | '/musicas'
    | `/musicas/${string}`,
) {
  return {
    ...sitePreview,
    url: new URL(path, siteOrigin),
    images: [
      {
        url: new URL('/opengraph-image.png?v=2', siteOrigin),
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: t.about.previewAlt,
      },
    ],
  };
}
