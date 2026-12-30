import { defaultPaletteName } from '@missa/design-tokens';
import { interfaceMessages as t } from '@missa/i18n';
import {
  ArrowDown,
  AudioLines,
  BookOpen,
  Guitar,
  Users,
  CalendarDays,
  ChevronDown,
  Download,
  ListMusic,
  Mic,
  Music,
} from 'lucide-react';
import { ButtonLink } from '../../components/ui/button';
import { LegalLinks } from '../legal/legal-links';
import { LISTS_PATH } from '../song-lists/list-address';
import { tunerEnabled } from '../tuner/tuner-enabled';
import { androidApp } from './android-app';
import { DevicePreview } from './device-preview';
import { FollowCecilia } from './follow-cecilia';
import { GuideLinks } from './guide-links';
import { RecommendCecilia } from './recommend-cecilia';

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
        <DemoVideo />
        <Audience />
        <HowItWorks />
        <Tutorials />
        <GuideLinks />
        <section
          aria-labelledby="transpose-title"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-6"
        >
          <div className="grid max-w-xl gap-2">
            <h2 id="transpose-title" className="text-2xl">
              {t.transposer.invitation}
            </h2>
            <p className="text-muted-foreground">{t.transposer.invitationText}</p>
          </div>
          <ButtonLink href="/transpositor">
            <Music aria-hidden="true" />
            {t.transposer.try}
          </ButtonLink>
        </section>
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-6">
          <div className="grid max-w-xl gap-2">
            <h2 className="text-2xl">{t.capoCalculator.title}</h2>
            <p className="text-muted-foreground">{t.capoCalculator.description}</p>
          </div>
          <ButtonLink href="/capotraste">{t.capoCalculator.try}</ButtonLink>
        </section>
        <ScreenGallery />
        <Features />
        <SongListsInvitation />
        {tunerEnabled() && <TunerInvitation />}
        <Questions />
        <Access />
        <RecommendCecilia labels={t.recommend} />
        <FollowCecilia labels={t.follow} />
        <LegalLinks labels={t.legal} />
      </div>
    </main>
  );
}

function Access() {
  const android = androidApp(
    process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL,
    process.env.NEXT_PUBLIC_ANDROID_APK_URL,
  );
  const apple = process.env.NEXT_PUBLIC_APP_STORE_URL;
  return (
    <section
      id="acesso"
      aria-labelledby="start-title"
      className="grid scroll-mt-6 gap-4 rounded-2xl border bg-card p-5 lg:p-8"
    >
      <h2 id="start-title" className="text-2xl lg:text-3xl">
        {t.about.startTitle}
      </h2>
      <p className="text-muted-foreground">{t.about.browserHint}</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/sign-in" size="lg">
          {t.about.browserAccess}
        </ButtonLink>
        <ButtonLink href="/sign-up" variant="outline" size="lg">
          {t.auth.createAccount}
        </ButtonLink>
        {android.from === 'store' && (
          <ButtonLink href={android.url} variant="outline" size="lg">
            {t.about.googlePlay}
          </ButtonLink>
        )}
        {android.from === 'apk' && (
          <ButtonLink href={android.url} variant="outline" size="lg">
            <Download aria-hidden="true" />
            {t.about.androidApk}
          </ButtonLink>
        )}
        {apple &&
          /^https:\/\/apps\.apple\.com\/br\/app\/(?:[a-z0-9%-]+\/)?id[1-9]\d*$/.test(apple) && (
            <ButtonLink href={apple} variant="outline" size="lg">
              {t.about.appStore}
            </ButtonLink>
          )}
      </div>
      {android.from === 'apk' && (
        <p className="max-w-prose text-sm text-muted-foreground">{t.about.androidApkHint}</p>
      )}
      {android.from !== 'store' && (
        <p className="text-sm text-muted-foreground">{t.about.googlePlaySoon}</p>
      )}
    </section>
  );
}

function Hero() {
  return (
    <header className="brand-panel">
      <div className="frame flex items-center justify-between border-b border-white/15 py-4">
        <div className="flex items-center gap-4">
          <img
            src="/brand/cecilia-medalhao.webp"
            alt={t.auth.iconDescription}
            width={44}
            height={44}
            className="medallion hidden size-11 lg:block"
          />
          <p className="text-2xl font-bold text-[var(--brand-gold-soft)]">{t.common.appName}</p>
        </div>
        <ButtonLink
          href="/sign-in"
          size="sm"
          variant="outline"
          className="border-[var(--brand-muted)] bg-transparent text-inherit hover:bg-white/10"
        >
          {t.about.haveAccount}
        </ButtonLink>
      </div>
      <div className="frame grid items-center gap-8 py-10 lg:grid-cols-[5fr_6fr] lg:gap-10 lg:py-16">
        <div className="grid justify-items-start gap-5">
          <h1 className="max-w-2xl text-4xl text-balance font-extrabold tracking-tight lg:text-6xl">
            {t.about.title}
          </h1>
          <p className="max-w-xl text-lg text-[var(--brand-muted)]">{t.about.intro}</p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink
              href="/sign-up"
              size="lg"
              className="bg-[var(--brand-gold)] text-[#13213e] hover:bg-[var(--brand-gold-soft)]"
            >
              {t.auth.createAccount}
            </ButtonLink>
            <a
              href="#como-funciona"
              className="inline-flex min-h-13 items-center gap-2 px-2 font-semibold hover:underline"
            >
              {t.about.walkthrough}
              <ArrowDown aria-hidden="true" size={18} />
            </a>
          </div>
          <p className="text-sm text-[var(--brand-muted)]">{t.about.free}</p>
          <div className="flex flex-wrap gap-x-5">
            <a
              href="#acesso"
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--brand-gold-soft)] underline underline-offset-4"
            >
              {t.about.accessOptions}
              <ArrowDown aria-hidden="true" size={18} />
            </a>
            <a
              href="#ajuda"
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--brand-gold-soft)] underline underline-offset-4"
            >
              <BookOpen aria-hidden="true" size={18} />
              {t.about.help.jump}
            </a>
          </div>
        </div>
        <DevicePreview />
      </div>
    </header>
  );
}

function DemoVideo() {
  const demo = t.about.demo;
  return (
    <section aria-labelledby="demo-title" className="mx-auto grid w-full max-w-4xl gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="demo-title" className="text-2xl lg:text-3xl">
          {demo.title}
        </h2>
        <p className="text-sm text-muted-foreground">{demo.duration}</p>
      </div>
      <video
        aria-label={demo.label}
        controls
        playsInline
        preload="none"
        poster="/brand/cecilia-demo.webp"
        width={1280}
        height={720}
        className="aspect-video w-full rounded-2xl bg-[#13213e]"
      >
        <source src="/brand/cecilia-demo.webm" type='video/webm; codecs="vp9"' />
        <source src="/brand/cecilia-demo.mp4" type="video/mp4" />
        <a href="/brand/cecilia-demo.mp4">{demo.label}</a>
      </video>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold text-primary">
          {demo.read}
        </summary>
        <p className="max-w-prose text-muted-foreground">{demo.description}</p>
      </details>
    </section>
  );
}

function Audience() {
  return (
    <section aria-labelledby="audience-title" className="grid gap-6">
      <h2 id="audience-title" className="text-2xl lg:text-3xl">
        {t.about.audience}
      </h2>
      <div className="grid gap-6 md:grid-cols-2">
        {[
          { icon: Guitar, title: t.about.solo, text: t.about.soloText },
          { icon: Users, title: t.about.team, text: t.about.teamText },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="grid content-start gap-3 border-l-2 border-primary pl-5">
            <h3 className="flex items-center gap-3 text-xl">
              <Icon aria-hidden="true" className="shrink-0 text-primary" />
              {title}
            </h3>
            <p className="max-w-lg text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SongListsInvitation() {
  return (
    <section aria-labelledby="songs-title" className="grid justify-items-start gap-4">
      <h2 id="songs-title" className="text-2xl lg:text-3xl">
        {t.songLists.title}
      </h2>
      <p className="max-w-xl text-muted-foreground">{t.songLists.aboutText}</p>
      <ButtonLink href={LISTS_PATH} variant="outline">
        {t.songLists.aboutLink}
      </ButtonLink>
    </section>
  );
}

function TunerInvitation() {
  return (
    <section
      aria-labelledby="tuner-title"
      className="brand-panel flex flex-wrap items-center justify-between gap-6 rounded-2xl p-6 lg:p-10"
    >
      <div className="grid max-w-xl gap-2">
        <h2 id="tuner-title" className="text-2xl">
          {t.about.tune}
        </h2>
        <p className="text-[var(--brand-muted)]">{t.about.tuneText}</p>
      </div>
      <ButtonLink
        href="/tuner"
        className="bg-[var(--brand-gold)] text-[#13213e] hover:bg-[var(--brand-gold-soft)]"
      >
        <AudioLines aria-hidden="true" />
        {t.about.tryTuner}
      </ButtonLink>
    </section>
  );
}

function ScreenGallery() {
  return (
    <section aria-labelledby="gallery-title" className="grid gap-6">
      <h2 id="gallery-title" className="text-2xl lg:text-3xl">
        {t.about.galleryTitle}
      </h2>
      <ul className="grid gap-8 md:grid-cols-3">
        {(['events', 'metronome', 'stage'] as const).map((screen) => {
          const { title, text, alt } = t.about.screens[screen];
          return (
            <li
              key={screen}
              className="grid grid-rows-[auto_auto_1fr] justify-items-center gap-2 text-center"
            >
              <img
                loading="lazy"
                src={`/brand/cecilia-${screen}.png`}
                alt={alt}
                width={390}
                height={844}
                className="mb-3 w-full max-w-56 rounded-[2rem] border-[6px] border-slate-950 bg-slate-950 ring-1 ring-slate-400"
              />
              <h3 className="text-xl">{title}</h3>
              <p className="max-w-xs text-muted-foreground">{text}</p>
            </li>
          );
        })}
      </ul>
    </section>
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
    <section
      id="como-funciona"
      tabIndex={-1}
      aria-labelledby="how-title"
      className="scroll-mt-8 grid gap-6"
    >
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

function Tutorials() {
  const help = t.about.help;
  return (
    <section
      id="ajuda"
      tabIndex={-1}
      aria-labelledby="help-title"
      className="grid scroll-mt-6 gap-5"
    >
      <div className="grid gap-2">
        <h2 id="help-title" className="text-2xl lg:text-3xl">
          {help.title}
        </h2>
        <p className="text-muted-foreground">{help.intro}</p>
      </div>
      <div className="grid gap-3">
        {help.guides.map(({ title, steps, tip }) => (
          <details key={title} className="group rounded-2xl border bg-card">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-4 font-semibold focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              {title}
              <ChevronDown aria-hidden="true" className="size-5 shrink-0 group-open:rotate-180" />
            </summary>
            <div className="grid max-w-3xl gap-4 px-5 pb-5">
              <ol className="grid list-decimal gap-3 pl-5 leading-relaxed marker:font-semibold">
                {steps.map((step) => (
                  <li key={step} className="pl-1">
                    {step}
                  </li>
                ))}
              </ol>
              <p className="rounded-xl bg-muted p-4 text-sm leading-relaxed">{tip}</p>
            </div>
          </details>
        ))}
      </div>
      <ButtonLink href="/manual" variant="outline" className="justify-self-start">
        <BookOpen aria-hidden="true" />
        {t.manual.seeAll}
      </ButtonLink>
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
