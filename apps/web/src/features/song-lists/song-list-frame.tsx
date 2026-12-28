import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LogoMark } from '../../components/brand/logo-mark';
import { ButtonLink } from '../../components/ui/button';
import { LegalLinks } from '../legal/legal-links';

/** Moldura das listas abertas: na paleta Cecília, como a apresentação, e sem a navegação do app. */
export function SongListFrame({ children }: { readonly children: ReactNode }) {
  return (
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground"
    >
      <div className="frame grid max-w-3xl gap-8 py-6 lg:py-10">
        <div className="flex items-center justify-between gap-4">
          <Link href="/about" className="flex min-h-11 items-center gap-2 font-bold">
            <LogoMark />
            {t.common.appName}
          </Link>
          <ButtonLink href="/sign-in" size="sm" variant="outline">
            {t.about.haveAccount}
          </ButtonLink>
        </div>
        {children}
        <LegalLinks labels={t.legal} />
      </div>
    </main>
  );
}

export function AccountInvitation() {
  return (
    <section
      aria-labelledby="open-sheets-title"
      className="panel grid justify-items-start gap-3 p-5"
    >
      <h2 id="open-sheets-title" className="text-xl">
        {t.songLists.openSheets}
      </h2>
      <p className="text-muted-foreground">{t.songLists.openSheetsText}</p>
      <ButtonLink href="/sign-up">{t.auth.createAccount}</ButtonLink>
    </section>
  );
}
