'use client';

import { useMessages } from '@missa/app-core';
import {
  ONBOARDING_CHOICES,
  ONBOARDING_STEPS,
  type OnboardingChoice,
  type OnboardingStep,
} from '@missa/domain';
import {
  AudioLines,
  CalendarDays,
  ListMusic,
  Metronome,
  Mic,
  MonitorPlay,
  Music,
  Search,
} from 'lucide-react';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Button } from '../../components/ui/button';
import { tunerEnabled } from '../tuner/tuner-enabled';

type FeatureStep = Exclude<OnboardingStep, 'welcome' | 'start'>;
const STEP_ICONS = {
  setlists: CalendarDays,
  library: Search,
  playlists: ListMusic,
  chords: Music,
  stage: MonitorPlay,
  warmup: Mic,
  instrument: AudioLines,
} as const;

/**
 * Apresentação do Cecília a quem abre o app pela primeira vez (BR52): a ideia, as principais
 * funcionalidades e como começar. Fica no marinho e dourado do ícone, como o acesso.
 */
export function OnboardingScreen({
  onSignIn,
  onFinish,
}: {
  onSignIn: () => void;
  onFinish: (choice: OnboardingChoice) => void;
}) {
  const messages = useMessages();
  const t = messages.onboarding;
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<OnboardingChoice>('invite');
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const step = ONBOARDING_STEPS[index] ?? 'welcome';
  const last = ONBOARDING_STEPS.length - 1;

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index]);
  const goTo = (next: number) => {
    moved.current = true;
    setIndex(Math.max(0, Math.min(last, next)));
  };

  return (
    <main id="content" className="brand-panel onboarding min-h-screen">
      <div className="mx-auto grid min-h-screen w-full max-w-5xl content-center gap-8 px-6 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-16">
        <div className="grid justify-items-center gap-4 text-center lg:justify-items-start lg:text-start">
          <img
            src="/brand/cecilia-medalhao.webp"
            alt={messages.auth.iconDescription}
            width={192}
            height={192}
            className={`medallion ${step === 'welcome' ? 'size-32' : 'hidden size-24 lg:block'} lg:size-48`}
          />
          <p className="hidden text-5xl font-extrabold tracking-tight text-[var(--brand-gold-soft)] lg:block">
            {messages.common.appName}
          </p>
        </div>
        <section aria-label={t.label} className="grid gap-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm text-[var(--brand-muted)]">
              {t.progress(index + 1, ONBOARDING_STEPS.length)}
            </p>
            {index > 0 && index < last && (
              <Button variant="ghost" className="onboarding-ghost" onClick={() => goTo(last)}>
                {t.skip}
              </Button>
            )}
          </div>
          <ol aria-hidden="true" className="onboarding-dots flex gap-1.5">
            {ONBOARDING_STEPS.map((item, position) => (
              <li key={item} data-current={position === index || undefined} />
            ))}
          </ol>
          {step === 'welcome' ? (
            <div className="grid gap-3">
              <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold lg:text-4xl">
                {t.welcome.title}
              </h1>
              <p className="text-[var(--brand-muted)] lg:text-lg">{t.welcome.text}</p>
            </div>
          ) : step === 'start' ? (
            <StartStep heading={heading} choice={choice} onChoose={setChoice} />
          ) : (
            <FeatureStepView step={step} heading={heading} />
          )}
          <div className="flex flex-wrap items-center gap-3">
            {index > 0 && (
              <Button
                variant="outline"
                className="onboarding-outline"
                onClick={() => goTo(index - 1)}
              >
                {t.back}
              </Button>
            )}
            {step === 'welcome' ? (
              <>
                <Button className="onboarding-primary" onClick={() => goTo(1)}>
                  {t.welcome.start}
                </Button>
                <Button variant="ghost" className="onboarding-ghost" onClick={onSignIn}>
                  {t.welcome.haveAccount}
                </Button>
              </>
            ) : step === 'start' ? (
              <Button className="onboarding-primary" onClick={() => onFinish(choice)}>
                {t.start.choices[choice].action}
              </Button>
            ) : (
              <Button className="onboarding-primary" onClick={() => goTo(index + 1)}>
                {t.next}
              </Button>
            )}
          </div>
          {step === 'start' && (
            <Button
              variant="ghost"
              className="onboarding-ghost justify-self-start"
              onClick={onSignIn}
            >
              {t.welcome.haveAccount}
            </Button>
          )}
        </section>
      </div>
    </main>
  );
}

function FeatureStepView({
  step,
  heading,
}: {
  step: FeatureStep;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const steps = useMessages().onboarding.steps;
  // Sem o afinador (desligado na web por configuração), o passo apresenta só o metrônomo.
  const metronomeOnly = step === 'instrument' && !tunerEnabled();
  const content = metronomeOnly ? steps.metronome : steps[step];
  const Icon = metronomeOnly ? Metronome : STEP_ICONS[step];
  return (
    <div className="grid gap-4">
      <span className="onboarding-icon" aria-hidden="true">
        <Icon size={28} strokeWidth={1.75} />
      </span>
      <p className="text-sm font-semibold tracking-wide text-[var(--brand-gold)] uppercase">
        {content.eyebrow}
      </p>
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold">
        {content.title}
      </h1>
      <p className="text-[var(--brand-muted)] lg:text-lg">{content.text}</p>
      <ul className="flex flex-wrap gap-2">
        {Object.values(content.features).map((feature) => (
          <li key={feature} className="onboarding-feature">
            {feature}
          </li>
        ))}
      </ul>
    </div>
  );
}

function StartStep({
  heading,
  choice,
  onChoose,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  choice: OnboardingChoice;
  onChoose: (choice: OnboardingChoice) => void;
}) {
  const t = useMessages().onboarding.start;
  return (
    <div className="grid gap-4">
      <p className="text-sm font-semibold tracking-wide text-[var(--brand-gold)] uppercase">
        {t.eyebrow}
      </p>
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold">
        {t.title}
      </h1>
      <div role="radiogroup" aria-label={t.label} className="grid gap-2">
        {ONBOARDING_CHOICES.map((option) => (
          <label key={option} className="onboarding-choice">
            <input
              type="radio"
              name="onboarding-choice"
              value={option}
              checked={choice === option}
              onChange={() => onChoose(option)}
            />
            <span>
              <b className="block">{t.choices[option].title}</b>
              <span className="text-sm text-[var(--brand-muted)]">{t.choices[option].text}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-sm text-[var(--brand-muted)]">{t.text}</p>
    </div>
  );
}
