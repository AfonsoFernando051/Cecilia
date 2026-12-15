'use client';

import { useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';

interface MethodDialogProps {
  readonly title: string;
  readonly intro: string;
  readonly open: boolean;
  readonly onClose: () => void;
  /** Leva o foco: quem abre este diálogo não é um `DialogTrigger`, que o receberia de volta. */
  readonly onCloseAutoFocus: (event: Event) => void;
  /** Montado só com o diálogo aberto: fechar esquece o que foi digitado e a recusa anterior. */
  readonly children: ReactNode;
}

/** Acrescenta um meio de entrada à conta: o que muda, o formulário e a desistência. */
export function MethodDialog({
  title,
  intro,
  open,
  onClose,
  onCloseAutoFocus,
  children,
}: MethodDialogProps) {
  const t = useMessages();
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogTitle className="text-xl">{title}</DialogTitle>
        <DialogDescription className="wrap-anywhere">{intro}</DialogDescription>
        {children}
        <DialogClose asChild>
          <Button variant="ghost" className="w-full">
            {t.account.signInMethods.notNow}
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
