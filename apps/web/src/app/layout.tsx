import { themeStylesheet } from '@missa/design-tokens';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { paletteScript } from '../features/appearance/palette-script';
import { CopyNotices } from '../features/downloads/copy-notices';
import { AppProviders } from '../providers/app-providers';
import './styles.css';

export const metadata: Metadata = {
  title: { default: 'Missa Música', template: '%s · Missa Música' },
  description: 'Protótipo de preparação musical para celebrações.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeStylesheet() }} />
        <script dangerouslySetInnerHTML={{ __html: paletteScript }} />
      </head>
      <body>
        <a href="#content" className="skip-link">
          Pular para o conteúdo
        </a>
        <AppProviders>
          <CopyNotices />
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
