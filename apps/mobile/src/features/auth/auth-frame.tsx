import { useApiMode } from '@missa/app-core';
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
  const demo = useApiMode() === 'demo';
  return (
    <Screen title={title} eyebrow="Missa Música" back={back}>
      {demo && (
        <>
          <Badge label="Protótipo" tone="mock" />
          <Muted>Login simulado: nenhuma conta real é criada e nada sai deste aparelho.</Muted>
        </>
      )}
      {children}
    </Screen>
  );
}
