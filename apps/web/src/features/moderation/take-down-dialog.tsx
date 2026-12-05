'use client';

import { useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../../components/ui/dialog';

export function TakeDownDialog({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive">Retirar do catálogo</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle className="text-xl">Retirar do catálogo</DialogTitle>
        <DialogDescription>
          A música some das buscas e não pode mais ser baixada. Repertórios que a usam mostram o
          item como indisponível.
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            Confirmar retirada
          </Button>
          <DialogClose asChild>
            <Button variant="outline">Voltar</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
