'use client';

import { useRef, useState } from 'react';
import type { MinistryActions } from './use-ministry-detail';

export function useIssueMinistryInvitation(ministryId: string, run: MinistryActions) {
  const issuing = useRef(false);
  const [pending, setPending] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const create = async (roleId: string) => {
    if (issuing.current || !roleId) return;
    issuing.current = true;
    setPending(true);
    try {
      const issued = await run((api) => api.ministries.createInvitation(ministryId, roleId));
      if (issued) setCode(issued.code);
    } finally {
      issuing.current = false;
      setPending(false);
    }
  };

  return { code, pending, create };
}
