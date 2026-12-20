'use client';

import { useDeviceReminders, useMessages } from '@missa/app-core';
import { BellOff, BellRing } from 'lucide-react';
import { useId } from 'react';
import { LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';

/**
 * Ativar e desativar os avisos neste navegador, em "Neste aparelho" (BR45). O navegador só pede a
 * permissão pelo clique em "Ativar neste navegador"; quando sai cada aviso é escolha da conta.
 */
export function BrowserReminders() {
  const text = useMessages().notifications.browser;
  const titleId = useId();
  const { notice, hint, ...reminders } = useDeviceReminders();
  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-3">
      <h2 id={titleId}>{text.title}</h2>
      <div className="panel grid justify-items-start gap-3 p-4">
        <Activation {...reminders} />
        {hint && <p className="notice notice-warning text-sm">{hint}</p>}
        {notice && (
          <p role="alert" className="notice notice-danger text-sm">
            {notice}
          </p>
        )}
      </div>
    </section>
  );
}

type ActivationProps = Pick<
  ReturnType<typeof useDeviceReminders>,
  'state' | 'pending' | 'activate' | 'deactivate'
>;

/** Se os avisos chegam aqui e o botão que muda isso; sem como ativar, só a explicação. */
function Activation({ state, pending, activate, deactivate }: ActivationProps) {
  const texts = useMessages().notifications;
  const text = texts.browser;
  switch (state) {
    case 'loading':
      return <LoadingState />;
    case 'unavailable':
      return <p className="text-muted-foreground">{text.unavailable}</p>;
    case 'unsupported':
      return <p className="text-muted-foreground">{text.unsupported}</p>;
    case 'unknown':
      return <p className="text-muted-foreground">{texts.loadFailed}</p>;
    case 'on':
    case 'off': {
      const on = state === 'on';
      const Icon = on ? BellRing : BellOff;
      return (
        <>
          <p role="status" className="flex items-start gap-2.5">
            <Icon
              aria-hidden
              size={20}
              strokeWidth={1.75}
              className={cn('mt-0.5 shrink-0', on ? 'text-success' : 'text-muted-foreground')}
            />
            {on ? text.on : text.off}
          </p>
          <Button
            variant={on ? 'outline' : 'default'}
            aria-disabled={pending}
            onClick={() => {
              if (!pending) void (on ? deactivate() : activate());
            }}
          >
            {pending && !on ? text.activating : on ? text.deactivate : text.activate}
          </Button>
        </>
      );
    }
  }
}
