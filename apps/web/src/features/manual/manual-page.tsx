import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages, type ManualTopic } from '@missa/i18n';
import { ButtonLink } from '../../components/ui/button';
import { ManualDownload } from './manual-download';

const { common, manual: t } = interfaceMessages;

/** O manual do usuário (BR70): sem conta e pronto do servidor, como os guias. */
export function ManualPage() {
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
            {common.appName}
          </a>
          <a
            href="/"
            className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
          >
            {t.backToApp}
          </a>
        </div>
      </header>
      <div className="mx-auto grid max-w-3xl gap-10 px-5 py-10 lg:py-16">
        <div className="grid gap-5">
          <h1 className="text-3xl font-extrabold text-balance lg:text-5xl">{t.title}</h1>
          <p className="text-lg leading-relaxed">{t.intro}</p>
          <ManualDownload />
        </div>
        <Contents />
        {t.chapters.map(({ id, title, intro, topics }) => (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-title`}
            className="grid scroll-mt-6 gap-6 border-t pt-8"
          >
            <div className="grid gap-2">
              <h2 id={`${id}-title`} className="text-2xl lg:text-3xl">
                {title}
              </h2>
              <p className="leading-7 text-muted-foreground">{intro}</p>
            </div>
            {topics.map((topic) => (
              <Topic key={topic.title} {...topic} />
            ))}
          </section>
        ))}
        <ButtonLink href="/" variant="outline" className="justify-self-start">
          {t.backToApp}
        </ButtonLink>
      </div>
    </main>
  );
}

function Contents() {
  return (
    <nav aria-labelledby="contents-title" className="grid gap-3 rounded-2xl border bg-card p-5">
      <h2 id="contents-title" className="text-xl">
        {t.contents}
      </h2>
      <ol className="grid list-decimal gap-x-8 pl-6 marker:text-muted-foreground sm:grid-cols-2">
        {t.chapters.map(({ id, title }) => (
          <li key={id} className="pl-1">
            <a
              href={`#${id}`}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
            >
              {title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Topic({ title, text, steps, tip }: ManualTopic) {
  return (
    <div className="grid gap-2">
      <h3 className="text-lg">{title}</h3>
      {text && <p className="leading-7">{text}</p>}
      {steps && (
        <ol className="grid list-decimal gap-2 pl-5 leading-7 marker:font-semibold">
          {steps.map((step) => (
            <li key={step} className="pl-1">
              {step}
            </li>
          ))}
        </ol>
      )}
      {tip && (
        <p className="rounded-xl bg-muted p-4 text-sm leading-relaxed">
          <strong>{t.tip}:</strong> {tip}
        </p>
      )}
    </div>
  );
}
