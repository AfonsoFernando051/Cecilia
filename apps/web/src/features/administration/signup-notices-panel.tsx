'use client';

import { useMessages, useSignupNotices } from '@missa/app-core';
import { BellRing, Mail } from 'lucide-react';
import { ErrorState, LoadingState } from '../../components/states';
import { Reminder } from '../profile/reminder-controls';

/** Por onde quem administra a plataforma sabe das contas novas (BR85). */
export function SignupNoticesPanel() {
  const t = useMessages();
  const text = t.signupNotices;
  const { status, preferences, change, failure } = useSignupNotices();

  return (
    <section aria-labelledby="signup-notices-title" className="grid gap-3">
      <h2 id="signup-notices-title" className="text-xl">
        {text.title}
      </h2>
      <p className="text-muted-foreground">{text.description}</p>
      {status.isPending && <LoadingState label={text.loading} />}
      {status.isError && !preferences && (
        <ErrorState error={status.error} onRetry={() => void status.refetch()} />
      )}
      {preferences && (
        <div className="panel divided">
          <Reminder
            icon={BellRing}
            title={text.push}
            note={text.pushNote}
            on={preferences.push}
            onToggle={(push) => change({ push })}
          />
          <Reminder
            icon={Mail}
            title={text.email}
            note={text.emailNote}
            on={preferences.email}
            onToggle={(email) => change({ email })}
          />
        </div>
      )}
      {failure && (
        <p role="alert" className="notice notice-danger text-sm">
          {failure}
        </p>
      )}
    </section>
  );
}
