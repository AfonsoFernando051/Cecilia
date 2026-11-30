import { themeStylesheet } from '@missa/design-tokens';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ThemeProvider } from 'next-themes';
import './styles.css';

export const metadata: Metadata = {
  title: 'Missa Música',
  description: 'Protótipo de preparação musical para celebrações.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <style>{themeStylesheet()}</style>
      </head>
      <body>
        <ThemeProvider attribute="class" enableSystem defaultTheme="system">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
