import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import { LockKeyhole } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink } from '../../components/ui/button';
import { linkPreview } from '../../features/public-site/link-preview';
import { Transposer } from '../../features/public-site/transposer';

const { title, description } = t.transposer;
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/transpositor' },
  openGraph: { ...linkPreview('/transpositor'), title, description },
};

export default function Page() {
  return (
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground"
    >
      <header className="brand-panel">
        <div className="frame grid gap-6 py-6 lg:py-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <a
              href="/about"
              className="inline-flex min-h-11 items-center text-2xl font-bold text-[var(--brand-gold-soft)]"
            >
              {t.common.appName}
            </a>
            <a
              href="/guias/transpor-cifra"
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {t.transposer.guide}
            </a>
          </div>
          <div className="grid gap-3">
            <h1 className="text-3xl font-extrabold tracking-tight lg:text-5xl">{title}</h1>
            <p className="text-[var(--brand-muted)]">{t.transposer.intro}</p>
          </div>
        </div>
      </header>
      <div className="frame grid gap-6 py-7">
        <p className="flex items-start gap-2 text-sm">
          <LockKeyhole aria-hidden="true" className="size-5 shrink-0 text-primary" />
          {t.transposer.privacy}
        </p>
        <noscript>{t.transposer.js}</noscript>
        <Transposer />
        <div className="flex flex-wrap items-center gap-4 border-t pt-6">
          <ButtonLink href="/about" variant="outline">
            {t.transposer.back}
          </ButtonLink>
          <ButtonLink href="/capotraste" variant="outline">
            {t.capoCalculator.title}
          </ButtonLink>
          <ButtonLink href="/sign-up">{t.auth.createAccount}</ButtonLink>
        </div>
      </div>
    </main>
  );
}
