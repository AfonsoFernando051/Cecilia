'use client';

import { useSyncExternalStore } from 'react';
import { useAppVisibility } from './services';

const alwaysVisible = () => true;
const noSubscription = () => () => undefined;

/** Se o app ou a aba está à vista. Sem a porta da plataforma, considera que sim. */
export function useVisible(): boolean {
  const visibility = useAppVisibility();
  return useSyncExternalStore(
    visibility ? visibility.subscribe : noSubscription,
    visibility ? visibility.isVisible : alwaysVisible,
    alwaysVisible,
  );
}
