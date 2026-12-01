import { CloudOff, Lock, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { describeError } from '../features/errors/api-error-message';
import { Button } from './ui/button';

export function LoadingState({ label = 'Carregando' }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="grid gap-3 py-4">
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
      <p className="font-serif text-xl">{title}</p>
      {message && <p className="text-text-muted">{message}</p>}
      {action}
    </div>
  );
}

const ICONS = { offline: CloudOff, forbidden: Lock, error: TriangleAlert } as const;

/** Mostra erro, ausência de rede ou de permissão de forma distinguível (DESIGN_SYSTEM). */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { kind, title, message } = describeError(error);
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
      {onRetry && kind !== 'forbidden' && (
        <Button variant="secondary" compact className="mt-3" onClick={onRetry}>
          Tentar de novo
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
