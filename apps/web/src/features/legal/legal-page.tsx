import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import Link from 'next/link';
import { LogoMark } from '../../components/brand/logo-mark';
import { PageHeader } from '../../components/page-header';
import { LegalLinks } from './legal-links';

export function LegalPage({ topic }: { readonly topic: 'privacy' | 'terms' }) {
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
        <PageHeader title={text.title} description={t.legal.inForce} />
        {text.sections.map((section) => (
          <section key={section.title} className="grid gap-2">
            <h2>{section.title}</h2>
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
        <section className="grid justify-items-start gap-2">
          <h2>{t.legal.contact}</h2>
          <p>{t.legal.contactIntro}</p>
          <a className="break-all underline" href={`mailto:${t.legal.contactEmail}`}>
            {t.legal.contactEmail}
          </a>
        </section>
        <Link className="justify-self-start underline" href="/delete-account">
          {t.deletionPage.title}
        </Link>
        <LegalLinks labels={t.legal} />
      </div>
    </main>
  );
}
