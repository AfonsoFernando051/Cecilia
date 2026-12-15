'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { useHydrated } from './use-hydrated';

interface FieldFrameProps {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string | null;
  readonly children: (ids: { id: string; describedBy: string | undefined }) => ReactNode;
}

function FieldFrame({ label, hint, error, children }: FieldFrameProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id}>{label}</label>
      {children({ id, describedBy })}
      {hint && (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="field-error">
          {error}
        </span>
      )}
    </div>
  );
}

type FieldProps = { label: string; hint?: string; error?: string | null };

export function TextField({
  label,
  hint,
  error,
  trailing,
  ...props
}: FieldProps & ComponentProps<'input'> & { readonly trailing?: ReactNode }) {
  const hydrated = useHydrated();
  return (
    <FieldFrame label={label} hint={hint} error={error}>
      {({ id, describedBy }) => {
        const input = (
          <input
            id={id}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            {...props}
            readOnly={props.readOnly || !hydrated}
          />
        );
        if (!trailing) return input;
        return (
          <div className="flex items-center gap-2">
            <div className="grid min-w-0 flex-1">{input}</div>
            {trailing}
          </div>
        );
      }}
    </FieldFrame>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  ...props
}: FieldProps & ComponentProps<'textarea'>) {
  const hydrated = useHydrated();
  return (
    <FieldFrame label={label} hint={hint} error={error}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          {...props}
          readOnly={props.readOnly || !hydrated}
        />
      )}
    </FieldFrame>
  );
}

export function SelectField({
  label,
  hint,
  error,
  children,
  ...props
}: FieldProps & ComponentProps<'select'>) {
  return (
    <FieldFrame label={label} hint={hint} error={error}>
      {({ id, describedBy }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          {...props}
        >
          {children}
        </select>
      )}
    </FieldFrame>
  );
}
