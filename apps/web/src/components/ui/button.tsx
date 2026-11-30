import type { ComponentProps } from 'react';

// Adapted from the shadcn/ui New York Button for the shared Missa Música tokens.
export function Button({ className, type = 'button', ...props }: ComponentProps<'button'>) {
  return (
    <button
      data-slot="button"
      className={['button inline-flex items-center justify-center gap-2', className]
        .filter(Boolean)
        .join(' ')}
      type={type}
      {...props}
    />
  );
}
