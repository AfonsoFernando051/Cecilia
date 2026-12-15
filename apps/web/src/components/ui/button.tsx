'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';
import { useHydrated } from './use-hydrated';

// Button do shadcn/ui com o cva do handoff de design. `sm` tem 44 px no toque e 36 px
// a partir de lg, para cumprir a regra de alvos de toque do próprio design.
export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg text-[15px] font-semibold whitespace-nowrap no-underline transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        outline: 'border border-input bg-card text-foreground hover:bg-accent',
        ghost: 'text-primary hover:bg-accent',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive-hover',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-[18px]',
        sm: 'h-11 rounded-md px-3.5 text-sm lg:h-9',
        lg: 'h-13 rounded-xl px-[22px] text-base',
        icon: 'size-11',
        'icon-sm': 'size-11 rounded-md lg:size-9',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

type ButtonStyleProps = VariantProps<typeof buttonVariants>;

export function Button({
  className,
  type = 'button',
  variant,
  size,
  ...props
}: ComponentProps<'button'> & ButtonStyleProps) {
  const hydrated = useHydrated();
  return (
    <button
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      // Enviado antes de o React assumir a página, o formulário recarregaria sem nada. Até lá
      // o botão não envia, sem ficar apagado: a troca de cor seria vista ao carregar.
      type={type === 'submit' && !hydrated ? 'button' : type}
      {...props}
    />
  );
}

export function ButtonLink({
  className,
  variant,
  size,
  ...props
}: ComponentProps<typeof Link> & ButtonStyleProps) {
  return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
