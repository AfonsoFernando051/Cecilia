'use client';

import { useFeatures, useIsAdmin, useIsModerator, useMessages } from '@missa/app-core';
import { useId } from 'react';
import { availableItems, itemsBeyondTheBar } from '../shell/navigation';
import { LinkRow } from './link-row';

/**
 * O que a barra inferior não traz. No computador tudo isto está na barra lateral, e o Perfil não
 * o repete.
 */
export function MoreSections() {
  const t = useMessages();
  const titleId = useId();
  const items = availableItems(itemsBeyondTheBar(useIsModerator(), t, useIsAdmin()), useFeatures());
  if (items.length === 0) return null;
  return (
    <nav aria-labelledby={titleId} className="grid gap-3 lg:hidden">
      <h2 id={titleId}>{t.profile.moreSections}</h2>
      <ul className="panel divided overflow-hidden">
        {items.map(({ href, label, icon }) => (
          <LinkRow key={href} href={href} icon={icon} title={label} />
        ))}
      </ul>
    </nav>
  );
}
