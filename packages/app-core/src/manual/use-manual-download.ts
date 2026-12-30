'use client';

import { useRef, useState } from 'react';
import { useApi, useSaveFile } from '../platform/services';
import { useIsOnline } from '../platform/use-is-online';

const FILE_NAME = 'manual-cecilia.pdf';

/** O manual em PDF (BR70). `null` onde não há quem faça o arquivo ou como entregá-lo. */
export function useManualDownload() {
  const { manual } = useApi();
  const saveFile = useSaveFile();
  const online = useIsOnline();
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!manual || !saveFile) return null;
  return {
    pending,
    failed,
    offline: !online,
    async run() {
      if (!online || lock.current) return;
      lock.current = true;
      setPending(true);
      setFailed(false);
      try {
        await saveFile(await manual.pdf(), FILE_NAME, 'application/pdf');
      } catch {
        setFailed(true);
      } finally {
        lock.current = false;
        setPending(false);
      }
    },
  };
}
