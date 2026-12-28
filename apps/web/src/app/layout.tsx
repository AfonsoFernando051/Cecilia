import { headers } from 'next/headers';
import { interfaceMessages as t } from '@missa/i18n';
import { themeStylesheet } from '@missa/design-tokens';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { paletteScript } from '../features/appearance/palette-script';
import { CopyNotices } from '../features/downloads/copy-notices';
import { ReminderClicks } from '../features/notifications/reminder-clicks';
import { sitePreview } from '../features/public-site/link-preview';
import { siteOrigin } from '../features/public-site/site-origin';
import { AppProviders } from '../providers/app-providers';
import './styles.css';

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: { default: t.common.appName, template: `%s · ${t.common.appName}` },
  description: t.common.appDescription,
  // A prévia do link no WhatsApp e nas redes; título e descrição são os de cada página, e a
  // imagem é a `opengraph-image.png` ao lado.
  openGraph: sitePreview,
  twitter: { card: 'summary_large_image' },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html lang={t.locale} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeStylesheet() }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: paletteScript }} />
      </head>
      <body>
        <a href="#content" className="skip-link">
          {t.navigation.skipToContent}
        </a>
        <AppProviders nonce={nonce}>
          <ReminderClicks />
          <CopyNotices />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
