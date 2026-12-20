'use client';

import { CloudOff, Lock, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useErrorDescription, useMessages } from '@missa/app-core';
import { Button } from './ui/button';

export function LoadingState({ label }: { label?: string }) {
  const t = useMessages();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label ?? t.common.loading}
      className="grid gap-3 py-4"
    >
      <div className="skeleton h-5 w-2/3" />
      <div className="skeleton h-5 w-1/2" />
      <div className="skeleton h-5 w-3/4" />
    </div>
  );
}

interface EmptyStateProps {
  readonly title: string;
  readonly message?: string;
  readonly action?: ReactNode;
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <div className="grid justify-items-start gap-2 border-y border-border py-8">
      <p className="text-xl">{title}</p>
      {message && <p className="text-muted-foreground">{message}</p>}
      {action}
    </div>
  );
}

const ICONS = { offline: CloudOff, forbidden: Lock, error: TriangleAlert } as const;

/** Mostra erro, ausência de rede ou de permissão de forma distinguível (DESIGN_SYSTEM). */
/** `children` é anunciado junto com o erro: o que a pessoa precisa saber sobre a falha. */
export function ErrorState({
  error,
  onRetry,
  children,
}: {
  error: unknown;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  const t = useMessages();
  const { kind, title, message } = useErrorDescription(error);
  const Icon = ICONS[kind];
  return (
    <div
      role="alert"
      className={`notice ${kind === 'forbidden' ? 'notice-warning' : 'notice-danger'}`}
    >
      <p className="flex items-center gap-2 font-semibold">
        <Icon aria-hidden size={18} />
        {title}
      </p>
      <p>{message}</p>
      {children}
      {onRetry && kind !== 'forbidden' && (
        <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
          {t.common.tryAgain}
        </Button>
      )}
    </div>
  );
}

/** Mensagem de resultado anunciada por leitores de tela. */
export function StatusMessage({ children }: { children: ReactNode }) {
  return (
    <p role="status" aria-live="polite" className="text-sm font-semibold text-success">
      {children}
    </p>
  );
}
