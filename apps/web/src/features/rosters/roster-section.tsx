'use client';

import { useMessages, useRoster, type RosterController } from '@missa/app-core';
import type { MinistryEvent, RosterAnswer, RosterEntry } from '@missa/domain';
import { rosterFunctionNames } from '@missa/i18n';
import { Pencil, UserMinus, UserPlus } from 'lucide-react';
import { useId, useState } from 'react';
import { ActionMenu, ActionMenuItem } from '../../components/action-menu';
import { ErrorState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { OwnAnswer } from './own-answer';
import { RosterDialog } from './roster-dialog';

const BADGE: Readonly<Record<RosterAnswer, string>> = {
  going: 'badge badge-success',
  not_going: 'badge badge-danger',
  pending: 'badge',
};

/** Quem toca e canta nesta data, e quem vai (BR59). Vazia, só aparece para quem pode montá-la. */
export function RosterSection({ event }: { readonly event: MinistryEvent }) {
  const t = useMessages();
  const titleId = useId();
  const roster = useRoster(event);
  const [editing, setEditing] = useState<RosterEntry | 'new' | null>(null);
  const { entries, own, canChange } = roster;
  if (roster.loadError) return <ErrorState error={roster.loadError} onRetry={roster.retry} />;
  if (!entries && canChange) return <LoadingRoster />;
  if (!entries || (entries.length === 0 && !canChange)) return null;

  const openForm = (target: RosterEntry | 'new') => {
    roster.clearFailure();
    setEditing(target);
  };
  return (
    <section aria-labelledby={titleId} className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-0.5">
          <h2 id={titleId}>{t.roster.title}</h2>
          {roster.summary && <p className="text-sm text-muted-foreground">{roster.summary}</p>}
        </div>
        {canChange && (
          <Button variant="outline" size="sm" onClick={() => openForm('new')}>
            <UserPlus aria-hidden />
            {t.roster.add}
          </Button>
        )}
      </div>
      {own && roster.canAnswer && <OwnAnswer roster={roster} own={own} />}
      {roster.failure && !editing && (
        <p role="alert" className="notice notice-danger">
          {roster.failure}
        </p>
      )}
      {entries.length === 0 ? (
        <p className="text-muted-foreground">{t.roster.empty}</p>
      ) : (
        <ul aria-labelledby={titleId} className="panel divided">
          {entries.map((entry) => (
            <RosterRow
              key={entry.userId}
              entry={entry}
              roster={roster}
              onEdit={() => openForm(entry)}
            />
          ))}
        </ul>
      )}
      {editing && (
        <RosterDialog
          roster={roster}
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

/**
 * Guarda o lugar da escala vazia enquanto ela carrega: se surgisse depois, empurraria o repertório
 * e um clique em andamento se perderia.
 */
function LoadingRoster() {
  const t = useMessages();
  return (
    <div className="grid gap-4">
      <p role="status" className="sr-only">
        {t.roster.loading}
      </p>
      <div aria-hidden className="flex flex-wrap items-center justify-between gap-3">
        <h2>{t.roster.title}</h2>
        <Button variant="outline" size="sm" disabled>
          <UserPlus />
          {t.roster.add}
        </Button>
      </div>
      <p aria-hidden className="skeleton">
        <span className="invisible">{t.roster.empty}</span>
      </p>
    </div>
  );
}

function RosterRow({
  entry,
  roster,
  onEdit,
}: {
  readonly entry: RosterEntry;
  readonly roster: RosterController;
  readonly onEdit: () => void;
}) {
  const t = useMessages();
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere">
        <p className="font-semibold">{entry.displayName}</p>
        <p className="text-sm text-muted-foreground">{rosterFunctionNames(entry, t)}</p>
        {entry.reason && <p className="text-sm">{t.roster.reasonIs(entry.reason)}</p>}
      </div>
      <span className={BADGE[entry.answer]}>{t.roster.answers[entry.answer]}</span>
      {roster.canChange && (
        <ActionMenu label={t.roster.actionsOf(entry.displayName)} disabled={roster.saving}>
          <ActionMenuItem icon={<Pencil aria-hidden />} onSelect={onEdit}>
            {t.roster.change}
          </ActionMenuItem>
          <ActionMenuItem
            tone="danger"
            icon={<UserMinus aria-hidden />}
            onSelect={() => void roster.remove(entry.userId)}
          >
            {t.roster.remove}
          </ActionMenuItem>
        </ActionMenu>
      )}
    </li>
  );
}
