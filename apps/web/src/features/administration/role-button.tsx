'use client';

import { useMessages } from '@missa/app-core';
import type { PlatformRole, User } from '@missa/domain';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';

interface RoleButtonProps {
  readonly user: User;
  readonly role: PlatformRole;
  readonly own: boolean;
  readonly disabled: boolean;
  readonly onChange: (granted: boolean) => void;
}

/** Concede ou retira um papel; o de administrador pede confirmação. */
export function RoleButton({ user, role, own, disabled, onChange }: RoleButtonProps) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const granted = !(role === 'admin' ? user.isAdmin : user.isModerator);
  const label = (granted ? t.administration.grant : t.administration.remove)[role];

  const confirmation = () => {
    if (granted) return t.administration.grantAdminMessage(user.displayName);
    return own
      ? t.administration.removeOwnAdminMessage
      : t.administration.removeAdminMessage(user.displayName);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-label={t.administration.actionFor(label, user.displayName)}
        onClick={() => (role === 'admin' ? setOpen(true) : onChange(granted))}
      >
        {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="text-xl">{label}</DialogTitle>
          <DialogDescription>{confirmation()}</DialogDescription>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={granted ? 'default' : 'destructive'}
              onClick={() => {
                setOpen(false);
                onChange(granted);
              }}
            >
              {label}
            </Button>
            <DialogClose asChild>
              <Button variant="outline">{t.common.back}</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
