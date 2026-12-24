import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import { AudioLines, BookOpen, CalendarDays, ListMusic, Mic, Music } from 'lucide-react';
import { ButtonLink } from '../../components/ui/button';
import { LegalLinks } from '../legal/legal-links';

const FEATURE_ICONS = {
  setlists: CalendarDays,
  library: BookOpen,
  chords: Music,
  stage: AudioLines,
  playlists: ListMusic,
  warmup: Mic,
} as const;

/**
 * Apresentação pública, para quem chega de uma busca ou de um link sem conhecer o app. Vem
 * pronta do servidor, porque os buscadores leem o HTML, e fica na paleta Cecília, como o acesso.
 */
export function AboutPage() {
  return (
    <main
      id="content"
      data-palette={defaultPaletteName}
      className="min-h-screen bg-background text-foreground"
    >
      <Hero />
      <div className="frame grid gap-14 py-12 lg:gap-20 lg:py-20">
        <Features />
        <HowItWorks />
        <Questions />
        <section aria-labelledby="start-title" className="grid justify-items-start gap-4">
          <h2 id="start-title" className="text-2xl lg:text-3xl">
            {t.about.startTitle}
          </h2>
          <ButtonLink href="/sign-up" size="lg">
            {t.auth.createAccount}
          </ButtonLink>
        </section>
        <LegalLinks labels={t.legal} />
      </div>
    </main>
  );
}

function Hero() {
  return (
    <header className="brand-panel">
      <div className="frame grid items-center gap-8 py-12 lg:grid-cols-[1fr_auto] lg:gap-16 lg:py-20">
        <div className="grid justify-items-start gap-5">
          <p className="text-lg font-bold text-[var(--brand-gold-soft)]">{t.common.appName}</p>
          <h1 className="text-4xl font-extrabold tracking-tight lg:text-6xl">{t.about.title}</h1>
          <p className="max-w-xl text-lg text-[var(--brand-muted)]">{t.about.intro}</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink
              href="/sign-up"
              size="lg"
              className="bg-[var(--brand-gold)] text-[#13213e] hover:bg-[var(--brand-gold-soft)]"
            >
              {t.auth.createAccount}
            </ButtonLink>
            <ButtonLink
              href="/sign-in"
              size="lg"
              variant="outline"
              className="border-[var(--brand-muted)] bg-transparent text-inherit hover:bg-white/10"
            >
              {t.about.haveAccount}
            </ButtonLink>
          </div>
          <p className="text-sm text-[var(--brand-muted)]">{t.about.free}</p>
        </div>
        <img
          src="/brand/cecilia-medalhao.webp"
          alt={t.auth.iconDescription}
          width={256}
          height={256}
          className="medallion hidden size-64 lg:block"
        />
      </div>
    </header>
  );
}

function Features() {
  return (
    <section aria-labelledby="features-title" className="grid gap-6">
      <h2 id="features-title" className="text-2xl lg:text-3xl">
        {t.auth.highlightsLabel}
      </h2>
      <ul className="grid gap-x-10 gap-y-8 md:grid-cols-2">
        {(Object.keys(FEATURE_ICONS) as Array<keyof typeof FEATURE_ICONS>).map((topic) => {
          const Icon = FEATURE_ICONS[topic];
          const { title, text } = t.onboarding.steps[topic];
          return (
            <li key={topic} className="flex items-start gap-4">
              <Icon aria-hidden="true" size={24} className="mt-1 shrink-0 text-primary" />
              <div className="grid gap-1">
                <h3 className="text-lg">{title}</h3>
                <p className="text-muted-foreground">{text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="grid gap-6">
      <h2 id="how-title" className="text-2xl lg:text-3xl">
        {t.about.howTitle}
      </h2>
      <ol className="grid gap-6 md:grid-cols-3">
        {t.about.how.map((step, index) => (
          <li key={step.title} className="panel grid content-start gap-2 p-5">
            <span aria-hidden="true" className="text-2xl font-extrabold text-primary">
              {index + 1}
            </span>
            <h3 className="text-lg">{step.title}</h3>
            <p className="text-muted-foreground">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Questions() {
  return (
    <section aria-labelledby="questions-title" className="grid gap-6">
      <h2 id="questions-title" className="text-2xl lg:text-3xl">
        {t.about.questionsTitle}
      </h2>
      <dl className="grid max-w-3xl gap-5">
        {t.about.questions.map(({ question, answer }) => (
          <div key={question} className="grid gap-1">
            <dt className="font-semibold">{question}</dt>
            <dd className="text-muted-foreground">{answer}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
