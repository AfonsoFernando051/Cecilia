'use client';

import { useFirstSteps, useMessages, useSession } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { Button, ButtonLink } from '../../components/ui/button';
import { firstStepsStore } from '../../providers/first-steps-store';

export function FirstStepsCard() {
  const { user } = useSession();
  return user ? <Guide key={user.id} userId={user.id} /> : null;
}

function Guide({ userId }: { userId: string }) {
  const t = useMessages().firstSteps;
  const router = useRouter();
  const guide = useFirstSteps(userId, firstStepsStore);
  const { progress, step } = guide;
  if (!progress) return null;

  if (progress.hidden) {
    return (
      <Button
        variant="ghost"
        className="mb-4"
        onClick={() => guide.update({ ...progress, hidden: false })}
      >
        {t.resume}
      </Button>
    );
  }

  function openEventForm() {
    guide.selectTarget();
    router.push('/events/new');
  }

  return (
    <section aria-label={t.title} className="mb-6 grid gap-3 rounded-2xl border bg-card p-5">
      <h2>{t.title}</h2>
      <p role="status" className="text-muted-foreground">
        {step === 'setlist' && !guide.canEditSetlist
          ? t.noEdit
          : step === 'choose'
            ? t.choose
            : t[step]}
      </p>
      {guide.storageError && <p role="status">{t.storageError}</p>}
      <div className="flex flex-wrap gap-2">
        {step === 'choose' && (
          <>
            <Button onClick={() => guide.update({ hidden: false, path: 'group' })}>
              {t.group}
            </Button>
            <Button
              variant="outline"
              onClick={() => guide.update({ hidden: false, path: 'personal' })}
            >
              {t.personal}
            </Button>
          </>
        )}
        {step === 'ministry' && <ButtonLink href="/ministries/join">{t.openMinistry}</ButtonLink>}
        {step === 'event' && <Button onClick={openEventForm}>{t.openEvent}</Button>}
        {step === 'setlist' && guide.eventId && guide.canEditSetlist && (
          <ButtonLink href={`/events/${guide.eventId}#setlist-title`}>{t.openSetlist}</ButtonLink>
        )}
        {guide.dataError && (
          <Button variant="outline" onClick={guide.retry}>
            {t.retry}
          </Button>
        )}
        {progress.path && (
          <Button variant="ghost" onClick={() => guide.update({ hidden: false, path: null })}>
            {t.change}
          </Button>
        )}
        <Button variant="ghost" onClick={() => guide.update({ ...progress, hidden: true })}>
          {t.dismiss}
        </Button>
      </div>
    </section>
  );
}
