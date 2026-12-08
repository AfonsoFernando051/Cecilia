'use client';

import { useMessages } from '@missa/app-core';

/** Identifica dados fictícios ou ações simuladas, como exige o kickoff da E1. */
export function MockBadge({ label }: { label?: string }) {
  const t = useMessages();
  return <span className="badge badge-mock">{label ?? t.common.mock}</span>;
}
