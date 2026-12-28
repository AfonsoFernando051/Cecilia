import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ButtonLink } from '../../../components/ui/button';
import { GuideLinks } from '../../../features/public-site/guide-links';
import { guides } from '../../../features/public-site/guides';
import { linkPreview } from '../../../features/public-site/link-preview';

type Props = { params: Promise<{ slug: string }> };

async function getGuide({ params }: Props) {
  const { slug } = await params;
  return guides.find((guide) => guide.path === '/guias/' + slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const {
    path,
    content: { title, description },
  } = await getGuide(props);
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { ...linkPreview(path), type: 'article', title, description },
  };
}

export default async function GuidePage(props: Props) {
  const { content, path } = await getGuide(props);
  return (
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground"
    >
      <header className="brand-panel">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <a
            href="/about"
            className="inline-flex min-h-11 items-center text-2xl font-bold text-[var(--brand-gold-soft)]"
          >
            {t.common.appName}
          </a>
          <a
            href="/about#ajuda"
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            {t.guides.help}
          </a>
        </div>
      </header>
      <div className="mx-auto grid max-w-3xl gap-10 px-5 py-10 lg:py-16">
        <article className="grid gap-8">
          <h1 className="text-3xl font-extrabold text-balance lg:text-5xl">{content.title}</h1>
          <p className="text-lg leading-relaxed">{content.intro}</p>
          {path === '/guias/transpor-cifra' && (
            <ButtonLink className="justify-self-start" href="/transpositor">
              {t.transposer.try}
            </ButtonLink>
          )}
          {content.sections.map(({ title, text }) => (
            <section key={title} className="grid gap-2">
              <h2 className="text-xl lg:text-2xl">{title}</h2>
              <p className="leading-7">{text}</p>
            </section>
          ))}
          <section className="grid gap-4 rounded-2xl border bg-card p-5">
            <h2 className="text-xl">{t.guides.practice}</h2>
            <p className="leading-7">{content.action}</p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/sign-up">{t.auth.createAccount}</ButtonLink>
              <ButtonLink href="/sign-in" variant="outline">
                {t.about.haveAccount}
              </ButtonLink>
            </div>
          </section>
        </article>
        <GuideLinks current={path} />
        <a
          href="/about"
          className="inline-flex min-h-11 items-center justify-self-start font-semibold underline underline-offset-4"
        >
          {t.guides.back}
        </a>
      </div>
    </main>
  );
}
