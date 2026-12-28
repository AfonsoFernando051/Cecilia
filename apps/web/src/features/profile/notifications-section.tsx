'use client';

import { useMessages, useNotificationPreferences } from '@missa/app-core';
import {
  SETLIST_LEAD_DAYS,
  SETLIST_REPEAT_HOURS,
  START_LEAD_MINUTES,
  type NotificationPreferences,
} from '@missa/domain';
import { AlarmClock, ListMusic, UserCheck } from 'lucide-react';
import { useId } from 'react';
import { LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { LeadChoice, Reminder } from './reminder-controls';

/**
 * Se cada aviso sai e quando, para a conta inteira, em "Sua conta" (BR44, ADR-044). Cada escolha
 * vale na hora; a linha de baixo diz se foi salva, e a recusa volta ao que o servidor tem.
 */
export function NotificationsSection({ title }: { title?: string } = {}) {
  const t = useMessages();
  const text = t.notifications;
  const titleId = useId();
  const noteId = useId();
  const { preferences, unknown, retry, change, saveStatus, error } = useNotificationPreferences();
  const progress =
    saveStatus === 'saving' ? t.common.saving : saveStatus === 'saved' ? text.saved : null;

  const body = preferences ? (
    <Choices preferences={preferences} onChange={change} />
  ) : unknown ? (
    <div role="alert" className="notice notice-danger grid justify-items-start gap-3">
      <p>{text.loadFailed}</p>
      <Button variant="outline" size="sm" onClick={retry}>
        {t.common.tryAgain}
      </Button>
    </div>
  ) : (
    <LoadingState />
  );

  return (
    <section aria-labelledby={titleId} aria-describedby={noteId} className="grid min-w-0 gap-3">
      <h2 id={titleId}>{title ?? text.title}</h2>
      <p id={noteId} className="text-sm text-muted-foreground">
        {text.accountNote}
      </p>
      {body}
      {/* Sempre na tela: o leitor de tela só anuncia mudanças de uma região que já existia. */}
      <p
        role="status"
        className={cn(
          'text-sm font-semibold empty:-mt-3',
          saveStatus === 'saved' ? 'text-success' : 'text-muted-foreground',
        )}
      >
        {progress}
      </p>
      {error && (
        <p role="alert" className="notice notice-danger text-sm">
          {error}
        </p>
      )}
    </section>
  );
}

interface ChoicesProps {
  readonly preferences: NotificationPreferences;
  readonly onChange: (next: NotificationPreferences) => void;
}

/** Os avisos, cada um com o interruptor e, ligado, quando ele sai. */
function Choices({ preferences, onChange }: ChoicesProps) {
  const text = useMessages().notifications;
  const { setlist, start } = preferences;
  const changeSetlist = (next: Partial<NotificationPreferences['setlist']>) =>
    onChange({ ...preferences, setlist: { ...setlist, ...next } });
  const changeStart = (next: Partial<NotificationPreferences['start']>) =>
    onChange({ ...preferences, start: { ...start, ...next } });
  return (
    <div className="panel divided">
      <Reminder
        icon={ListMusic}
        title={text.setlist}
        note={text.setlistNote}
        on={setlist.enabled}
        onToggle={(enabled) => changeSetlist({ enabled })}
      >
        <LeadChoice
          label={text.setlistLead}
          options={SETLIST_LEAD_DAYS}
          value={setlist.leadDays}
          name={text.daysBefore}
          onChoose={(leadDays) => changeSetlist({ leadDays })}
        />
        <LeadChoice
          label={text.setlistRepeat}
          options={SETLIST_REPEAT_HOURS}
          value={setlist.repeatHours}
          name={text.repeats}
          onChoose={(repeatHours) => changeSetlist({ repeatHours })}
        />
        <p className="reminder-summary">
          {text.setlistSummary(
            text.daysBefore(setlist.leadDays),
            setlist.repeatHours === null ? null : text.repeats(setlist.repeatHours),
          )}
        </p>
      </Reminder>
      <Reminder
        icon={AlarmClock}
        title={text.start}
        on={start.enabled}
        onToggle={(enabled) => changeStart({ enabled })}
      >
        <LeadChoice
          label={text.startLead}
          options={START_LEAD_MINUTES}
          value={start.leadMinutes}
          name={text.minutesBefore}
          onChoose={(leadMinutes) => changeStart({ leadMinutes })}
        />
        <p className="reminder-summary">
          {text.startSummary(text.minutesBefore(start.leadMinutes))}
        </p>
      </Reminder>
      <Reminder
        icon={UserCheck}
        title={text.roster}
        note={text.rosterNote}
        on={preferences.roster.enabled}
        onToggle={(enabled) => onChange({ ...preferences, roster: { enabled } })}
      />
    </div>
  );
}
