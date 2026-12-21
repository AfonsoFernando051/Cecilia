import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import Link from 'next/link';
import { LogoMark } from '../../components/brand/logo-mark';
import { PageHeader } from '../../components/page-header';
import { LegalLinks } from './legal-links';

export function LegalPage({ topic }: { readonly topic: 'privacy' | 'terms' | 'copyright' }) {
  const text = t.legal[topic];
  return (
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground"
    >
      <div className="frame grid max-w-2xl gap-6 py-10">
        <Link href="/" className="flex items-center gap-2 justify-self-start font-bold">
          <LogoMark />
          {t.common.appName}
        </Link>
        <PageHeader title={text.title} description={t.legal.review} />
        <p>{text.intro}</p>
        <p>{text.detail}</p>
        <Link className="justify-self-start underline" href="/delete-account">
          {t.deletionPage.title}
        </Link>
        <LegalLinks labels={t.legal} />
      </div>
    </main>
  );
}
