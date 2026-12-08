import { interfaceMessages as t } from '@missa/i18n';
import { themeStylesheet } from '@missa/design-tokens';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { paletteScript } from '../features/appearance/palette-script';
import { CopyNotices } from '../features/downloads/copy-notices';
import { AppProviders } from '../providers/app-providers';
import './styles.css';

export const metadata: Metadata = {
  title: { default: t.common.appName, template: `%s · ${t.common.appName}` },
  description: t.common.appDescription,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={t.locale} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeStylesheet() }} />
        <script dangerouslySetInnerHTML={{ __html: paletteScript }} />
      </head>
      <body>
        <a href="#content" className="skip-link">
          {t.navigation.skipToContent}
        </a>
        <AppProviders>
          <CopyNotices />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
