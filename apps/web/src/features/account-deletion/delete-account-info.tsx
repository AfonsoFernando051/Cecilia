'use client';

import { useMessages } from '@missa/app-core';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import { defaultPaletteName } from '@missa/design-tokens';
import Link from 'next/link';
import { LogoMark } from '../../components/brand/logo-mark';
import { PageHeader } from '../../components/page-header';
import { ButtonLink } from '../../components/ui/button';
import { LegalLinks } from '../legal/legal-links';

/**
 * Página pública sobre a exclusão de conta: as lojas pedem um endereço em que se possa pedir
 * a exclusão sem o app instalado. Também confirma um pedido recém-feito: aí não explica como
 * pedir, e leva ao início. Fica na paleta Cecília, como o acesso: já não há conta.
 */
export function DeleteAccountInfo({ requested }: { readonly requested: boolean }) {
  const t = useMessages();
  return (
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground"
    >
      <div className="frame grid max-w-2xl gap-6 py-10">
        <Link
          href="/"
          className="flex items-center gap-2 justify-self-start font-bold no-underline"
        >
          <LogoMark />
          {t.common.appName}
        </Link>
        <PageHeader title={t.deletionPage.title} />
        {requested && (
          <p role="status" className="notice notice-warning">
            {t.deletionPage.requested(ACCOUNT_DELETION_GRACE_DAYS)}
          </p>
        )}
        {!requested && (
          <section className="grid gap-2" aria-labelledby="how-title">
            <h2 id="how-title">{t.deletionPage.howTitle}</h2>
            <p>{t.deletionPage.how}</p>
            <p>
              {t.deletionPage.googleBefore} <Link href="/recover">{t.auth.forgotPassword}</Link>{' '}
              {t.deletionPage.googleAfter}
            </p>
          </section>
        )}
        <section className="grid gap-2" aria-labelledby="what-title">
          <h2 id="what-title">{t.deletionPage.whatTitle}</h2>
          <ul className="grid list-disc gap-1 pl-5">
            <li>{t.deletionPage.leavesMinistries}</li>
            <li>{t.deletionPage.copiesErased}</li>
            <li>{t.deletionPage.dataErased(ACCOUNT_DELETION_GRACE_DAYS)}</li>
            <li>{t.deletionPage.contentStays}</li>
            <li>{t.deletionPage.recordsKept}</li>
          </ul>
        </section>
        {requested ? (
          <ButtonLink href="/" className="justify-self-start">
            {t.deletionPage.goHome}
          </ButtonLink>
        ) : (
          <ButtonLink href="/sign-in" className="justify-self-start">
            {t.deletionPage.signInToRequest}
          </ButtonLink>
        )}
        <LegalLinks labels={t.legal} />
      </div>
    </main>
  );
}
