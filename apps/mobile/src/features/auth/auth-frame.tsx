import { useApiMode, useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { Badge } from '../../ui/badge';
import { Screen } from '../../ui/screen';
import { Muted } from '../../ui/text';

export function AuthFrame({
  title,
  back,
  children,
}: {
  title: string;
  back?: boolean;
  children: ReactNode;
}) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  return (
    <Screen title={title} eyebrow={t.common.appName} back={back}>
      {demo && (
        <>
          <Badge label={t.common.prototype} tone="mock" />
          <Muted>{t.auth.simulatedOnDevice}</Muted>
        </>
      )}
      {children}
    </Screen>
  );
}
