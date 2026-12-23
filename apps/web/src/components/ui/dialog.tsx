'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useRef } from 'react';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

/** `null` quando ninguém tem o foco, como no Safari depois de um clique num botão. */
function focusedElement(): HTMLElement | null {
  const { activeElement, body } = document;
  return activeElement instanceof HTMLElement && activeElement !== body ? activeElement : null;
}

/**
 * O Radix só devolve o foco a um `DialogTrigger`. Aberto por outro caminho, como o item de um menu,
 * o diálogo o devolve a quem o tinha ao abrir: quem usa o teclado continua de onde estava.
 */
export function DialogContent({
  children,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-overlay" />
      <DialogPrimitive.Content
        className="dialog-content"
        onOpenAutoFocus={(event) => {
          opener.current = focusedElement();
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (event.defaultPrevented || !opener.current) return;
          event.preventDefault();
          // A tela pode ter rolado até uma confirmação: o foco não a tira da vista.
          opener.current.focus({ preventScroll: true });
        }}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
