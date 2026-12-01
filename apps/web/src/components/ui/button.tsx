import Link from 'next/link';
import type { ComponentProps } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: '',
  secondary: 'button-secondary',
  ghost: 'button-ghost',
  danger: 'button-danger',
};

function buttonClass(variant: ButtonVariant, compact: boolean, className?: string) {
  return [
    'button inline-flex items-center justify-center gap-2',
    VARIANT_CLASS[variant],
    compact ? 'button-compact' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
}

interface ButtonStyleProps {
  readonly variant?: ButtonVariant;
  readonly compact?: boolean;
}

// Adaptado do Button do shadcn/ui (New York) para os tokens do Missa Música.
export function Button({
  className,
  type = 'button',
  variant = 'primary',
  compact = false,
  ...props
}: ComponentProps<'button'> & ButtonStyleProps) {
  return (
    <button
      data-slot="button"
      className={buttonClass(variant, compact, className)}
      type={type}
      {...props}
    />
  );
}

export function ButtonLink({
  className,
  variant = 'primary',
  compact = false,
  ...props
}: ComponentProps<typeof Link> & ButtonStyleProps) {
  return <Link className={buttonClass(variant, compact, className)} {...props} />;
}
