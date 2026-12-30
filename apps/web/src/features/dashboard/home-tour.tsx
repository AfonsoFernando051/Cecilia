'use client';

import { useFeatures, useMessages, useSession } from '@missa/app-core';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button, ButtonLink } from '../../components/ui/button';
import { markHomeTourSeen, shouldShowHomeTour } from '../../providers/home-tour-storage';
import { tunerEnabled } from '../tuner/tuner-enabled';
import { homeTourSteps } from './home-tour-steps';
import { followTarget } from './tour-position';

export function HomeTour({ canCreate }: { readonly canCreate: boolean }) {
  const t = useMessages().homeTour;
  const features = useFeatures();
  const accountId = useSession().user?.id ?? null;
  const tuner = tunerEnabled();
  const steps = homeTourSteps({ features, tuner });
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const progress = useId();
  const title = useId();
  const description = useId();
  const open = index !== null;
  const step = index === null ? null : (steps[index] ?? null);
  const last = index === steps.length - 1;
  const target = step?.target ?? null;

  useLayoutEffect(() => {
    if (accountId && shouldShowHomeTour(accountId)) setIndex(0);
  }, [accountId]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    element.showModal();
    forward.current?.focus();
    return () => element.close();
  }, [open]);

  useLayoutEffect(() => {
    if (index === null || !panel.current || !body.current || !ring.current) return;
    body.current.scrollTop = 0;
    return followTarget(target, ring.current, panel.current);
  }, [index, target]);

  function finish() {
    if (accountId) markHomeTourSeen(accountId);
    setIndex(null);
  }

  function goTo(next: number) {
    // O botão Voltar some no primeiro passo; o foco não pode sumir com ele.
    forward.current?.focus();
    setIndex(next);
  }

  const content =
    step && (step.name === 'instrument' && !tuner ? t.metronomeOnly : t.steps[step.name]);
  const Icon = step?.icon;

  return (
    <>
      <Button className="justify-self-start" size="sm" variant="ghost" onClick={() => setIndex(0)}>
        {t.replay}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={`${progress} ${title}`}
        aria-describedby={description}
        className="visible fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent text-foreground backdrop:bg-transparent"
        onCancel={(event) => {
          event.preventDefault();
          finish();
        }}
      >
        {index !== null && step && content && Icon && (
          <>
            <div
              ref={ring}
              aria-hidden
              data-testid="home-tour-ring"
              className="absolute rounded-xl border-2 border-primary shadow-[0_0_0_200vmax_rgb(0_0_0/0.62)]"
            />
            <div
              ref={panel}
              data-testid="home-tour-panel"
              className="absolute flex flex-col gap-4 overflow-hidden rounded-2xl border bg-card p-5 shadow-xl [@media(max-height:30rem)]:gap-3 [@media(max-height:30rem)]:p-4"
            >
              <div aria-hidden className="flex shrink-0 gap-1">
                {steps.map(({ name }, position) => (
                  <span
                    key={name}
                    className={`h-1 flex-1 rounded-full ${position <= index ? 'bg-primary' : 'bg-muted'}`}
                  />
                ))}
              </div>
              <div className="-my-2 flex shrink-0 items-center justify-between gap-2">
                <p id={progress} className="text-xs font-semibold text-muted-foreground">
                  {t.step(index + 1, steps.length)}
                </p>
                {last ? (
                  <span className="min-h-9" />
                ) : (
                  <Button variant="ghost" size="sm" className="-me-3" onClick={finish}>
                    {t.skip}
                  </Button>
                )}
              </div>
              {/* Em tela baixa só o conteúdo rola, também pelo teclado: os botões ficam à vista. */}
              <div
                ref={body}
                role="group"
                aria-labelledby={title}
                tabIndex={0}
                className="grid min-h-0 grid-cols-1 gap-4 overflow-y-auto"
              >
                <div aria-live="polite" aria-atomic="true" className="grid grid-cols-1 gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary"
                    >
                      <Icon size={22} strokeWidth={1.75} />
                    </span>
                    <h2 id={title} className="min-w-0 text-lg leading-tight font-bold">
                      {content.title}
                    </h2>
                  </div>
                  <p id={description} className="text-[0.9375rem] leading-relaxed">
                    {content.text}
                  </p>
                  {content.features.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5 [@media(max-height:37.5rem)]:hidden">
                      {content.features.map((feature) => (
                        <li
                          key={feature}
                          className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground"
                        >
                          {feature}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {last && (
                  <div className="grid grid-cols-1 gap-2 *:h-auto *:min-h-11 *:py-1.5 *:text-center *:whitespace-normal">
                    {canCreate && (
                      <ButtonLink href="/events/new" variant="outline" size="sm" onClick={finish}>
                        {t.actions.createEvent}
                      </ButtonLink>
                    )}
                    {features.catalog && (
                      <ButtonLink href="/songs" variant="outline" size="sm" onClick={finish}>
                        {t.actions.searchSongs}
                      </ButtonLink>
                    )}
                    <ButtonLink
                      href="/ministries/join"
                      variant="outline"
                      size="sm"
                      onClick={finish}
                    >
                      {t.actions.joinMinistry}
                    </ButtonLink>
                  </div>
                )}
              </div>
              <div className="flex shrink-0 justify-end gap-2 *:max-lg:flex-1">
                {index > 0 && (
                  <Button variant="outline" size="sm" onClick={() => goTo(index - 1)}>
                    {t.back}
                  </Button>
                )}
                <Button ref={forward} size="sm" onClick={last ? finish : () => goTo(index + 1)}>
                  {last ? t.finish : index === 0 ? t.begin : t.next}
                </Button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
