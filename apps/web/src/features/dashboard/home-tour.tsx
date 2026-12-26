'use client';

import { useMessages, useSession } from '@missa/app-core';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/button';
import { markHomeTourSeen, shouldShowHomeTour } from '../../providers/home-tour-storage';
import { followTarget } from './tour-position';

const steps = ['ministry', 'search'] as const;

export function HomeTour() {
  const t = useMessages().homeTour;
  const accountId = useSession().user?.id ?? null;
  const [step, setStep] = useState<0 | 1 | null>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const title = useId();
  const description = useId();
  const open = step !== null;

  useLayoutEffect(() => {
    if (accountId && shouldShowHomeTour(accountId)) setStep(0);
  }, [accountId]);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    element.showModal();
    return () => element.close();
  }, [open]);

  useLayoutEffect(() => {
    if (step === null || !panel.current || !ring.current) return;
    return followTarget(steps[step], ring.current, panel.current);
  }, [step]);

  function finish() {
    if (accountId) markHomeTourSeen(accountId);
    setStep(null);
  }

  return (
    <>
      <Button className="justify-self-start" size="sm" variant="ghost" onClick={() => setStep(0)}>
        {t.replay}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        aria-describedby={description}
        className="visible fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent text-foreground backdrop:bg-transparent"
        onCancel={(event) => {
          event.preventDefault();
          finish();
        }}
      >
        {step !== null && (
          <>
            <div
              ref={ring}
              aria-hidden
              className="absolute rounded-xl border-2 border-primary shadow-[0_0_0_200vmax_rgb(0_0_0/0.62)]"
            />
            <div
              ref={panel}
              className="absolute grid w-[min(23rem,100%_-_2rem)] gap-3 overflow-y-auto rounded-2xl border bg-card p-4 shadow-xl"
            >
              <div aria-live="polite" aria-atomic="true" className="grid gap-2">
                <h2 id={title} className="text-sm font-semibold text-primary">
                  {t.step(step + 1, steps.length)}
                </h2>
                <p id={description}>{t[steps[step]]}</p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-1">
                <Button variant="ghost" size="sm" className="me-auto" onClick={finish}>
                  {t.skip}
                </Button>
                {step === 1 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      forward.current?.focus();
                      setStep(0);
                    }}
                  >
                    {t.back}
                  </Button>
                )}
                <Button ref={forward} size="sm" onClick={step === 0 ? () => setStep(1) : finish}>
                  {step === 0 ? t.next : t.finish}
                </Button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
